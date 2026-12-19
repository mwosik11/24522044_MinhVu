import cors from 'cors';
import type { RequestHandler } from 'express';

/**
 * Granular CORS: exact-origin allowlist (no wildcards, no reflection, no credentials).
 * `cors` only decides which response headers to send — the browser enforces them, but the
 * request has already run on the server. `rejectForeignOrigins` closes that gap for writes.
 */
export function corsAllowlist(allowed: readonly string[]): RequestHandler {
  const set = new Set(allowed);
  return cors({
    origin: (origin, callback) => callback(null, origin === undefined || set.has(origin)),
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type'],
    maxAge: 600,
    credentials: false,
  });
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** State-changing requests from a browser on a foreign origin are refused before any handler runs. */
export function rejectForeignOrigins(allowed: readonly string[], selfOrigins: readonly string[] = []): RequestHandler {
  const set = new Set([...allowed, ...selfOrigins]);
  return (req, res, next) => {
    const origin = req.get('origin');
    if (SAFE_METHODS.has(req.method) || origin === undefined || set.has(origin)) return next();
    res.status(403).json({ error: 'Origin not allowed' });
  };
}