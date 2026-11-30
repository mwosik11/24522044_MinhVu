// [LAB5][Setup server + Ex 1.2 + Ex 2.2] Express 5 app — CORS, JSON body limit, routers, centralized error handler
import express from 'express';
import cors from 'cors';
import { reelsRouter } from './routes/reels.js';
import { messagesRouter } from './routes/messages.js';

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }));
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api/v2/reels', reelsRouter);
  app.use('/api/v2/rooms', messagesRouter);

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  // Express 5 forwards async handler rejections here — no try/catch + next(err) needed
  app.use((err, req, res, _next) => {
    const status = err.status ?? (err.name === 'ValidationError' ? 400 : 500);
    if (status >= 500) console.error('[api]', err);
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  });
  return app;
}