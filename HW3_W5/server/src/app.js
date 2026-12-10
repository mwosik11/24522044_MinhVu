import express from 'express';
import cors from 'cors';
import { errorHandler, notFound } from './middleware/errorHandler.js';

export function createApp({ clientOrigins }) {
  const app = express();

  // Behind a reverse proxy (Render/Railway/Nginx), this makes req.ip the real client IP (rate limiting).
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(cors({ origin: clientOrigins }));
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: false, limit: '2kb' })); // pusher-js sends form-encoded auth requests

  app.get('/api/health', (req, res) => res.json({ ok: true, uptimeSec: Math.round(process.uptime()) }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}