import type { RedisClient } from '../db/redis.js';

export interface LimitDecision { allowed: boolean; remaining: number; retryAfterMs: number }

export interface QuotaOptions { limit: number; windowMs: number }

/**
 * Sliding-window counter: the current fixed window's count plus the previous window's count weighted by
 * how much of it still overlaps the sliding window. Two INCR-able counters per identity, O(1) memory.
 */
export function slidingWindowDecision(
  previousCount: number,
  currentCount: number,
  elapsedMs: number,
  { limit, windowMs }: QuotaOptions
): LimitDecision {
  const weight = (windowMs - elapsedMs) / windowMs;
  const estimated = previousCount * weight + currentCount;
  if (estimated + 1 <= limit) {
    return { allowed: true, remaining: Math.max(0, Math.floor(limit - estimated - 1)), retryAfterMs: 0 };
  }
  // Earliest moment at which one more request fits under the limit.
  const budget = limit - 1 - currentCount;
  let retryAfterMs: number;
  if (budget >= 0 && previousCount > 0) {
    retryAfterMs = Math.ceil(windowMs * (1 - budget / previousCount) - elapsedMs);
  } else {
    // Wait for the next window, where today's count becomes the weighted "previous" one.
    const nextBudget = limit - 1;
    const intoNext = currentCount > nextBudget ? Math.ceil(windowMs * (1 - nextBudget / currentCount)) : 0;
    retryAfterMs = windowMs - elapsedMs + intoNext;
  }
  return { allowed: false, remaining: 0, retryAfterMs: Math.max(1, retryAfterMs) };
}

/**
 * The same decision inside Redis, executed atomically: GET both counters, then INCR + PEXPIRE the current one.
 * The keys share a {hash tag} so the script also works on Redis Cluster.
 */
export const SLIDING_WINDOW_LUA = `
local previous = tonumber(redis.call('GET', KEYS[1]) or '0')
local current = tonumber(redis.call('GET', KEYS[2]) or '0')
local elapsed = tonumber(ARGV[1])
local window = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local estimated = previous * ((window - elapsed) / window) + current
if estimated + 1 > limit then
  return {0, previous, current}
end
local count = redis.call('INCR', KEYS[2])
if count == 1 then
  redis.call('PEXPIRE', KEYS[2], window * 2)
end
return {1, previous, count - 1}
`;

export interface MediaQuota {
  consume(identity: string, now?: number): Promise<LimitDecision>;
}

export class QuotaUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaUnavailableError';
  }
}

function windowKeys(identity: string, windowIndex: number): [string, string] {
  const base = `media-sign:{${identity}}`;
  return [`${base}:${windowIndex - 1}`, `${base}:${windowIndex}`];
}

export function createRedisMediaQuota(redis: RedisClient, options: QuotaOptions): MediaQuota {
  return {
    async consume(identity, now = Date.now()) {
      const windowIndex = Math.floor(now / options.windowMs);
      const elapsed = now - windowIndex * options.windowMs;
      let reply: unknown;
      try {
        reply = await redis.eval(SLIDING_WINDOW_LUA, {
          keys: windowKeys(identity, windowIndex),
          arguments: [String(elapsed), String(options.windowMs), String(options.limit)]
        });
      } catch (error) {
        throw new QuotaUnavailableError(`Redis quota store unavailable: ${(error as Error).message}`);
      }
      const [allowed, previous, current] = (reply as unknown[]).map(Number) as [number, number, number];
      const decision = slidingWindowDecision(previous, current, elapsed, options);
      // The script already decided; the TS function only derives remaining/retry-after from the same inputs.
      return allowed === 1 ? { ...decision, allowed: true } : { ...decision, allowed: false };
    }
  };
}

/** Development-only, single-process fallback with identical semantics. Never used in production. */
export function createMemoryMediaQuota(options: QuotaOptions): MediaQuota & { reset(): void } {
  const counters = new Map<string, number>();
  return {
    async consume(identity, now = Date.now()) {
      const windowIndex = Math.floor(now / options.windowMs);
      const elapsed = now - windowIndex * options.windowMs;
      const [previousKey, currentKey] = windowKeys(identity, windowIndex);
      for (const key of counters.keys()) {
        const index = Number(key.slice(key.lastIndexOf(':') + 1));
        if (index < windowIndex - 1) counters.delete(key);
      }
      const decision = slidingWindowDecision(counters.get(previousKey) ?? 0, counters.get(currentKey) ?? 0, elapsed, options);
      if (decision.allowed) counters.set(currentKey, (counters.get(currentKey) ?? 0) + 1);
      return decision;
    },
    reset() {
      counters.clear();
    }
  };
}

/** Production without Redis fails closed: every request is refused instead of silently unlimited. */
export function createFailClosedQuota(): MediaQuota {
  return {
    async consume() {
      throw new QuotaUnavailableError('Redis is required for the distributed media-signing quota in production');
    }
  };
}
