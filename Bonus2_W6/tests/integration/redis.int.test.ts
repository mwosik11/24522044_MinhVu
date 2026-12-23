import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectRedis, type RedisClient } from '../../src/db/redis.js';
import { createRedisMediaQuota } from '../../src/services/mediaRateLimiter.js';

const url = process.env['REDIS_URL'];

describe.skipIf(!url)('Redis: atomic sliding-window quota (INCR + PEXPIRE in one Lua script)', () => {
  let redis: RedisClient;
  beforeAll(async () => {
    redis = await connectRedis(url!);
  });
  afterAll(async () => redis?.quit());

  it('admits exactly `limit` of 50 concurrent requests', async () => {
    const quota = createRedisMediaQuota(redis, { limit: 10, windowMs: 60_000 });
    const uid = randomUUID();
    const now = Date.now();
    const decisions = await Promise.all(Array.from({ length: 50 }, () => quota.consume(uid, now)));
    expect(decisions.filter((d) => d.allowed)).toHaveLength(10);
    expect(decisions.filter((d) => !d.allowed).every((d) => d.retryAfterMs > 0)).toBe(true);
  });

  it('keys the quota by identity and sets a TTL on the counter', async () => {
    const quota = createRedisMediaQuota(redis, { limit: 1, windowMs: 60_000 });
    const [a, b] = [randomUUID(), randomUUID()];
    const now = Date.now();
    expect((await quota.consume(a, now)).allowed).toBe(true);
    expect((await quota.consume(a, now)).allowed).toBe(false);
    expect((await quota.consume(b, now)).allowed).toBe(true);
    const key = `media-sign:{${a}}:${Math.floor(now / 60_000)}`;
    expect(await redis.get(key)).toBe('1');
    const ttl = await redis.pTTL(key);
    expect(ttl).toBeGreaterThan(60_000);
    expect(ttl).toBeLessThanOrEqual(120_000);
  });

  it('slides the window: the previous window keeps counting with a decreasing weight', async () => {
    const quota = createRedisMediaQuota(redis, { limit: 2, windowMs: 10_000 });
    const uid = randomUUID();
    const start = Math.floor(Date.now() / 10_000) * 10_000;
    await quota.consume(uid, start + 100);
    await quota.consume(uid, start + 200);
    expect((await quota.consume(uid, start + 10_100)).allowed).toBe(false);
    expect((await quota.consume(uid, start + 16_000)).allowed).toBe(true);
  });

  it('reports the store as unavailable instead of allowing the request', async () => {
    const broken = await connectRedis(url!);
    await broken.quit();
    const quota = createRedisMediaQuota(broken, { limit: 1, windowMs: 1_000 });
    await expect(quota.consume('x')).rejects.toThrow(/unavailable/);
  });
});
