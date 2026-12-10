import express from 'express';
import cors from 'cors';
import { reelsRouter } from './routes/reels.js';
import { caseRouter } from './routes/case.js';
import { readLimiter, writeLimiter } from './middleware/rateLimits.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { appealsRouter } from './routes/appeals.js';

export function createApp({ clientOrigin }) {
  const app = express();

  // Behind a reverse proxy (Render/Railway/Nginx), this makes req.ip the real client IP (rate limiting).
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true, uptimeSec: Math.round(process.uptime()) }));

  // Reads: 100 req/min. Writes: 10 req/min (applied to non-GET requests only).
  app.use('/api/v2', (req, res, next) => (req.method === 'GET' ? readLimiter : writeLimiter)(req, res, next))
  app.use('/api/v2/reels', reelsRouter);
  app.use('/api/v2/case', caseRouter);;
  app.use('/api/v2/appeals', appealsRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}