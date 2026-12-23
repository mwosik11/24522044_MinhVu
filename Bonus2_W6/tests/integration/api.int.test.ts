import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createPrismaClient, type Db } from '../../src/db/prisma.js';
import { connectRedis, type RedisClient } from '../../src/db/redis.js';
import { createFirebaseAuth } from '../../src/middleware/firebaseAuth.js';
import { provisionUser } from '../../src/scripts/provisionUser.js';
import { seedRbac } from '../../src/scripts/seedRbac.js';
import { createAuditLog } from '../../src/services/auditLog.js';
import { createRedisMediaQuota } from '../../src/services/mediaRateLimiter.js';
import { createS3MediaSigner } from '../../src/services/mediaSigner.js';
import { createRbacService } from '../../src/services/rbac.js';
import { CDN, memoryRepository } from '../helpers.js';

const databaseUrl = process.env['DATABASE_URL'];
const redisUrl = process.env['REDIS_URL'];

/** The real HTTP app on real PostgreSQL RBAC/audit and the real Redis quota; only Firebase is faked. */
describe.skipIf(!databaseUrl || !redisUrl)('API on live PostgreSQL + Redis', () => {
  let db: Db;
  let redis: RedisClient;
  let app: ReturnType<typeof createApp>;
  const run = randomUUID().slice(0, 8);
  const tokens = { member: `member-${run}`, moderator: `moderator-${run}` };

  beforeAll(async () => {
    db = createPrismaClient(databaseUrl!);
    redis = await connectRedis(redisUrl!);
    await seedRbac(db);
    await provisionUser(db, { firebaseUid: tokens.member, email: `${tokens.member}@test.local`, displayName: 'Member', role: 'member', allowPrivileged: false });
    await provisionUser(db, { firebaseUid: tokens.moderator, email: `${tokens.moderator}@test.local`, displayName: 'Mod', role: 'moderator', allowPrivileged: true });
    app = createApp({
      // Test double: the token string is the uid.
      authenticate: createFirebaseAuth(async (token) => ({ uid: token })),
      rbac: createRbacService(db),
      contentRepository: memoryRepository(),
      auditLog: createAuditLog(db),
      mediaQuota: createRedisMediaQuota(redis, { limit: 2, windowMs: 60_000 }),
      mediaSigner: createS3MediaSigner({ endpoint: 'https://acct.r2.cloudflarestorage.com', region: 'auto', bucket: 'b', accessKeyId: 'AKID', secretAccessKey: 'secret' }),
      corsOrigins: [],
      cdnPublicBaseUrl: CDN,
      signedUrlTtlSeconds: 120
    });
  });
  afterAll(async () => {
    await redis?.quit();
    await db?.$disconnect();
  });

  it('a member may create content but may not write the moderation ledger', async () => {
    const created = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', `Bearer ${tokens.member}`)
      .send({ username: 'm', caption: 'hi', mediaUrl: `${CDN}/uploads/a.png`, clientRequestId: randomUUID() });
    expect(created.status).toBe(201);
    const audit = await request(app)
      .post('/api/v2/moderation/audit')
      .set('Authorization', `Bearer ${tokens.member}`)
      .send({ action: 'hide', targetType: 'post', targetId: 'p', details: {} });
    expect(audit.status).toBe(403);
  });

  it('a moderator appends to and reads the PostgreSQL ledger', async () => {
    const targetId = `post-${run}`;
    const appended = await request(app)
      .post('/api/v2/moderation/audit')
      .set('Authorization', `Bearer ${tokens.moderator}`)
      .set('X-Request-Id', `req-${run}`)
      .send({ action: 'hide', targetType: 'post', targetId, details: { reason: 'spam' } });
    expect(appended.status).toBe(201);
    expect(appended.body.requestId).toBe(`req-${run}`);
    const trail = await request(app).get(`/api/v2/moderation/audit/post/${targetId}`).set('Authorization', `Bearer ${tokens.moderator}`);
    expect(trail.status).toBe(200);
    expect(trail.body).toHaveLength(1);
    expect(trail.body[0]).toMatchObject({ action: 'hide', details: { reason: 'spam' } });
  });

  it('signs real presigned URLs until the Redis quota answers 429', async () => {
    const sign = () => request(app).post('/api/v2/media/sign').set('Authorization', `Bearer ${tokens.member}`).send({ mimeType: 'image/webp', size: 2048 });
    const first = await sign();
    expect(first.status).toBe(200);
    expect(new URL(first.body.uploadUrl).searchParams.get('X-Amz-SignedHeaders')).toContain('content-length');
    expect((await sign()).status).toBe(200);
    const limited = await sign();
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeDefined();
  });
});
