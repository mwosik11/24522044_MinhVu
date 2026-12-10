import express from 'express';
import cors from 'cors';
import { createRoomsRouter } from './routes/rooms.js';
import { createPusherAuthRouter } from './routes/pusherAuth.js';
import { createVerifyFirebaseToken } from './middleware/verifyFirebaseToken.js';
import { readLimiter } from './middleware/rateLimits.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

// Dependencies are injected so tests can run without Firebase, Pusher or MongoDB.
export function createApp({ clientOrigins, verifyIdToken, pusher }) {
  const app = express();
  const verifyToken = createVerifyFirebaseToken(verifyIdToken);

  // Behind a reverse proxy (Render/Railway/Nginx), this makes req.ip the real client IP (rate limiting).
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(cors({ origin: clientOrigins }));
  app.use(express.json({ limit: '10kb' }));
  app.use(express.urlencoded({ extended: false, limit: '2kb' })); // pusher-js sends form-encoded auth requests

  app.get('/api/health', (req, res) => res.json({ ok: true, uptimeSec: Math.round(process.uptime()) }));

  app.use('/api', readLimiter);
  app.use('/api/v2/rooms', createRoomsRouter({ verifyToken }));
  app.use('/api/pusher', createPusherAuthRouter({ verifyToken, pusher }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}