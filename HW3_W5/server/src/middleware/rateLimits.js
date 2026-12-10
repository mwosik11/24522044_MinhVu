import { rateLimit } from 'express-rate-limit';

const common = { windowMs: 60_000, standardHeaders: 'draft-8', legacyHeaders: false };

// Reading history and authorizing channels
export const readLimiter = rateLimit({ ...common, limit: 120, message: { error: 'Rate limit exceeded: 120 reads per minute' } });

// Posting messages (enough for a fast chat, too low for a spam bot)
export const writeLimiter = rateLimit({ ...common, limit: 30, message: { error: 'Rate limit exceeded: 30 messages per minute' } });