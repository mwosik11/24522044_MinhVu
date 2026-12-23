import { describe, expect, it } from 'vitest';
import {
  createFailClosedQuota,
  createMemoryMediaQuota,
  QuotaUnavailableError,
  slidingWindowDecision
} from '../src/services/mediaRateLimiter.js';

const options = { limit: 10, windowMs: 60_000 };

describe('sliding-window counter math', () => {
  it('weights the previous window by its remaining overlap', () => {
    // 25% into the window: 75% of the previous 8 hits still count → 6 + 3 = 9, one more fits.
    expect(slidingWindowDecision(8, 3, 15_000, options)).toMatchObject({ allowed: true, remaining: 0 });
    // 4 current hits → 6 + 4 = 10 already: refused.
    expect(slidingWindowDecision(8, 4, 15_000, options).allowed).toBe(false);
  });
  it('computes when the next request will fit', () => {
    const decision = slidingWindowDecision(8, 4, 15_000, options);
    // Need previous*(1 - t/W) <= 5 → t >= 22.5 s into the window → 7.5 s from now.
    expect(decision.retryAfterMs).toBe(7_500);
    const after = slidingWindowDecision(8, 4, 15_000 + decision.retryAfterMs, options);
    expect(after.allowed).toBe(true);
  });
  it('waits into the next window when the current one alone is full', () => {
    const decision = slidingWindowDecision(0, 10, 50_000, options);
    expect(decision.allowed).toBe(false);
    // 10 s to the boundary, then 10*(1 - t/W) <= 9 → t >= 6 s.
    expect(decision.retryAfterMs).toBe(16_000);
  });
});

describe('development in-memory quota', () => {
  it('allows exactly the limit, then refuses, per identity', async () => {
    const quota = createMemoryMediaQuota({ limit: 2, windowMs: 1_000 });
    expect((await quota.consume('u1', 100)).allowed).toBe(true);
    expect((await quota.consume('u1', 200)).allowed).toBe(true);
    expect((await quota.consume('u1', 300)).allowed).toBe(false);
    expect((await quota.consume('u2', 300)).allowed).toBe(true);
  });
  it('slides: old hits stop counting as the window moves', async () => {
    const quota = createMemoryMediaQuota({ limit: 2, windowMs: 1_000 });
    await quota.consume('u1', 100);
    await quota.consume('u1', 200);
    expect((await quota.consume('u1', 1_100)).allowed).toBe(false); // previous window still weighs 90%
    expect((await quota.consume('u1', 1_600)).allowed).toBe(true); // 40% of 2 = 0.8 < 1
    expect((await quota.consume('u1', 2_999)).allowed).toBe(true);
  });
  it('production without Redis fails closed', async () => {
    await expect(createFailClosedQuota().consume('u1')).rejects.toBeInstanceOf(QuotaUnavailableError);
  });
});
