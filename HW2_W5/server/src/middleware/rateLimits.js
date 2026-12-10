import { rateLimit } from 'express-rate-limit';

// Policy published in client/public/llms.txt:
// read-only endpoints (used by autonomous read tools) → 100 requests / minute / IP
export const readLimiter = rateLimit({
  windowMs: 60_000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded: 100 read requests per minute' },
});

// mutation endpoints (consent-gated tools) → 10 requests / minute / IP
export const writeLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded: 10 write requests per minute' },
});