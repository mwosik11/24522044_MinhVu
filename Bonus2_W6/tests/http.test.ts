import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createFailClosedQuota } from '../src/services/mediaRateLimiter.js';
import { bearer, buildApp, CDN, TOKENS } from './helpers.js';

const post = () => ({ username: 'minh', caption: 'Hello', mediaUrl: `${CDN}/uploads/uid-member/a.jpg`, clientRequestId: randomUUID() });

describe('authentication and RBAC at the route boundary', () => {
  it('401 without a Bearer token, with WWW-Authenticate', async () => {
    const res = await request(buildApp().app).post('/api/v2/posts').send(post());
    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toBe('Bearer');
  });
  it('401 for a token Firebase rejects', async () => {
    const res = await request(buildApp().app).post('/api/v2/posts').set(bearer('forged')).send(post());
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/Invalid or expired/);
  });
  it('403 for a verified identity that is not provisioned in PostgreSQL', async () => {
    const res = await request(buildApp().app).post('/api/v2/posts').set(bearer(TOKENS.ghost)).send(post());
    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/not provisioned/);
  });
  it('403 when the role lacks the permission (member cannot write the audit log)', async () => {
    const res = await request(buildApp().app)
      .post('/api/v2/moderation/audit')
      .set(bearer(TOKENS.member))
      .send({ action: 'hide', targetType: 'post', targetId: 'p1', details: {} });
    expect(res.status).toBe(403);
    expect(res.body.requiredPermission).toBe('moderation:write');
  });
  it('ignores a UID smuggled in the body: the author is the verified token subject', async () => {
    const { app, repository } = buildApp();
    const res = await request(app).post('/api/v2/posts').set(bearer(TOKENS.member)).send({ ...post(), authorUid: 'victim' });
    expect(res.status).toBe(400); // strict schema refuses unknown keys
    expect(repository.posts).toHaveLength(0);
  });
});

describe('MongoDB content routes', () => {
  it('creates a post (201) and replays the same clientRequestId idempotently (200)', async () => {
    const { app, repository } = buildApp();
    const body = post();
    const first = await request(app).post('/api/v2/posts').set(bearer(TOKENS.member)).send(body);
    expect(first.status).toBe(201);
    expect(first.body.authorUid).toBe('uid-member');
    const replay = await request(app).post('/api/v2/posts').set(bearer(TOKENS.member)).send(body);
    expect(replay.status).toBe(200);
    expect(replay.headers['idempotent-replay']).toBe('true');
    expect(replay.body.id).toBe(first.body.id);
    expect(repository.posts).toHaveLength(1);
  });
  it('rejects media that does not come from the signed-upload CDN', async () => {
    const res = await request(buildApp().app)
      .post('/api/v2/posts')
      .set(bearer(TOKENS.member))
      .send({ ...post(), mediaUrl: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
    const evil = await request(buildApp().app)
      .post('/api/v2/posts')
      .set(bearer(TOKENS.member))
      .send({ ...post(), mediaUrl: `${CDN}.evil.test/x.jpg` });
    expect(evil.status).toBe(400);
  });
  it('requires a UUID clientRequestId on reels too', async () => {
    const res = await request(buildApp().app)
      .post('/api/v2/reels')
      .set(bearer(TOKENS.member))
      .send({ title: 'Clip', videoUrl: `${CDN}/uploads/v.mp4`, fps: 60, verticalRecoilDeg: 2 });
    expect(res.status).toBe(400);
    expect(res.body.issues[0].path).toBe('clientRequestId');
  });
  it('streak snapshots need streaks:write, which a member does not have', async () => {
    const res = await request(buildApp().app)
      .post('/api/v2/streaks')
      .set(bearer(TOKENS.member))
      .send({ teamId: 'mdfc', teamName: 'Man Dan FC', consecutiveLosses: 3, leaguePosition: 18, points: 10, sourceMatchId: 'm1' });
    expect(res.status).toBe(403);
  });
  it('validates list limits', async () => {
    expect((await request(buildApp().app).get('/api/v2/posts?limit=0')).status).toBe(400);
    expect((await request(buildApp().app).get('/api/v2/posts?limit=5')).status).toBe(200);
  });
});

describe('append-only moderation audit', () => {
  it('records the actor from PostgreSQL RBAC, not from the body', async () => {
    const { app, auditLog } = buildApp();
    const res = await request(app)
      .post('/api/v2/moderation/audit')
      .set(bearer(TOKENS.moderator))
      .set('X-Request-Id', 'req-123')
      .send({ action: 'hide', targetType: 'post', targetId: 'p1', details: { reason: 'spam' } });
    expect(res.status).toBe(201);
    expect(auditLog.events[0]).toMatchObject({ actorId: '00000000-0000-4000-8000-000000000002', requestId: 'req-123' });
  });
  it('refuses actorId in the payload and invalid path parameters', async () => {
    const app = buildApp().app;
    const smuggled = await request(app)
      .post('/api/v2/moderation/audit')
      .set(bearer(TOKENS.moderator))
      .send({ action: 'hide', targetType: 'post', targetId: 'p1', details: {}, actorId: 'x' });
    expect(smuggled.status).toBe(400);
    const badTake = await request(app).get('/api/v2/moderation/audit/post/p1?take=1000').set(bearer(TOKENS.moderator));
    expect(badTake.status).toBe(400);
    const ok = await request(app).get('/api/v2/moderation/audit/post/p1').set(bearer(TOKENS.moderator));
    expect(ok.status).toBe(200);
  });
  it('exposes no update or delete endpoint', async () => {
    const app = buildApp().app;
    expect((await request(app).put('/api/v2/moderation/audit/post/p1').set(bearer(TOKENS.moderator))).status).toBe(404);
    expect((await request(app).delete('/api/v2/moderation/audit/post/p1').set(bearer(TOKENS.moderator))).status).toBe(404);
  });
});

describe('POST /api/v2/media/sign', () => {
  const file = { mimeType: 'image/png', size: 1024 };
  it('signs a short-lived PUT bound to the validated type and size', async () => {
    const { app, signed } = buildApp();
    const res = await request(app).post('/api/v2/media/sign').set(bearer(TOKENS.member)).send(file);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({ method: 'PUT', expiresIn: 120, headers: { 'Content-Type': 'image/png', 'Content-Length': '1024' } });
    expect(res.body.publicUrl).toMatch(new RegExp(`^${CDN}/uploads/uid-member/[0-9a-f-]{36}\\.png$`));
    expect(signed[0]).toMatchObject({ mimeType: 'image/png', size: 1024, expiresInSeconds: 120 });
  });
  it('rejects unsupported types and oversize files', async () => {
    const app = buildApp().app;
    expect((await request(app).post('/api/v2/media/sign').set(bearer(TOKENS.member)).send({ mimeType: 'text/html', size: 10 })).status).toBe(400);
    expect((await request(app).post('/api/v2/media/sign').set(bearer(TOKENS.member)).send({ mimeType: 'image/png', size: 6 * 1024 * 1024 })).status).toBe(400);
    expect((await request(app).post('/api/v2/media/sign').set(bearer(TOKENS.member)).send({ mimeType: 'video/mp4', size: 40 * 1024 * 1024 })).status).toBe(200);
  });
  it('returns 429 with Retry-After once the per-user quota is used up, without affecting other users', async () => {
    const app = buildApp().app;
    for (let i = 0; i < 3; i += 1) {
      expect((await request(app).post('/api/v2/media/sign').set(bearer(TOKENS.member)).send(file)).status).toBe(200);
    }
    const limited = await request(app).post('/api/v2/media/sign').set(bearer(TOKENS.member)).send(file);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect((await request(app).post('/api/v2/media/sign').set(bearer(TOKENS.moderator)).send(file)).status).toBe(200);
  });
  it('fails closed (503) when the quota store is unavailable', async () => {
    const { app, signed } = buildApp({ mediaQuota: createFailClosedQuota() });
    const res = await request(app).post('/api/v2/media/sign').set(bearer(TOKENS.member)).send(file);
    expect(res.status).toBe(503);
    expect(signed).toHaveLength(0);
  });
});

describe('HTTP hygiene', () => {
  it('returns 400 for malformed JSON instead of a 500', async () => {
    const res = await request(buildApp().app).post('/api/v2/posts').set(bearer(TOKENS.member)).set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
  it('replaces an unsafe X-Request-Id', async () => {
    const res = await request(buildApp().app).get('/healthz').set('X-Request-Id', '<script>alert(1)</script>');
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('sends CORS headers only to allow-listed origins', async () => {
    const app = buildApp().app;
    const allowed = await request(app).get('/api/v2/posts').set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const denied = await request(app).get('/api/v2/posts').set('Origin', 'https://evil.test');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('/healthz reports 503 when a dependency is down', async () => {
    const res = await request(buildApp({ health: async () => ({ postgres: 'up', redis: 'down' }) }).app).get('/healthz');
    expect(res.status).toBe(503);
    expect(res.body.dependencies.redis).toBe('down');
  });
  it('turns unexpected repository errors into a 500 with the request id, without leaking details', async () => {
    const { app } = buildApp({
      contentRepository: { ...buildApp().repository, listPosts: async () => { throw new Error('secret connection string'); } }
    });
    const res = await request(app).get('/api/v2/posts');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(res.body.requestId).toBeTruthy();
  });
  it('serves the API under /api/v2 only', async () => {
    expect((await request(buildApp().app).post('/api/v1/media/sign')).status).toBe(404);
  });
});
