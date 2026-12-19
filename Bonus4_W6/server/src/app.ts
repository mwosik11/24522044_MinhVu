import { existsSync } from 'node:fs';
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import type { Env } from './config/env.js';
import { EvidenceStore } from './lib/evidenceStore.js';
import { aiStreamRouter } from './routes/aiStream.js';
import { evidenceRouter } from './routes/evidence.js';
import { corsAllowlist, rejectForeignOrigins } from './security/cors.js';
import { permissionsPolicy, securityHeaders } from './security/headers.js';

export interface AppOptions {
  env: Env;
  store?: EvidenceStore;
  uploadsPerMinute?: number;
}

export function createApp({ env, store = new EvidenceStore(), uploadsPerMinute }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // one proxy hop (Vercel/Render/Nginx) so rate limiting sees the real client IP

  const production = env.NODE_ENV === 'production';
  app.use(securityHeaders({ production, connectOrigins: [] }));
  app.use(permissionsPolicy);
  app.use('/api', corsAllowlist(env.CLIENT_ORIGINS));
  app.use('/api', rejectForeignOrigins(env.CLIENT_ORIGINS, [`http://localhost:${env.PORT}`, `http://127.0.0.1:${env.PORT}`]));
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/api/v1/evidence', evidenceRouter({ store, maxBytes: env.MAX_UPLOAD_BYTES, ...(uploadsPerMinute ? { uploadsPerMinute } : {}) }));
  app.use('/api/v1/ai', aiStreamRouter(env.AI_TOKEN_INTERVAL_MS));
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Production: serve the built client from the same origin, under the same CSP
  if (env.SERVE_CLIENT_DIR && existsSync(env.SERVE_CLIENT_DIR)) {
    const dir = path.resolve(env.SERVE_CLIENT_DIR);
    app.use(express.static(dir, { index: 'index.html', maxAge: '1h', setHeaders: (res, file) => {
      if (file.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
    } }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(dir, 'index.html'));
    });
  }

  const errors: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
    const status = typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number' ? err.status : 500;
    if (status >= 500) console.error(err);
    // Never leak stack traces or internals
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : 'Bad request' });
  };
  app.use(errors);
  return app;
}