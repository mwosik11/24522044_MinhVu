import cors from 'cors';
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import { IdempotencyConflictError, type PostService } from './services/postService';
import { createPostsRouter } from './routes/posts';
import { authenticatePostMutation } from './middleware/auth';

export function createApp(service: PostService, authenticate: RequestHandler = authenticatePostMutation) {
  const app = express();
  const allowedOrigin = process.env.WEB_ORIGIN || 'http://localhost:5173';

  app.use(cors({ origin: allowedOrigin, credentials: false }));
  app.use(express.json({ limit: '32kb' }));
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/v2/posts', createPostsRouter(service, authenticate));

  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error instanceof IdempotencyConflictError) {
      res.status(409).json({ error: error.message, code: 'IDEMPOTENCY_KEY_REUSED' });
      return;
    }
    if (error instanceof SyntaxError && 'body' in error) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    console.error('[api] Unhandled request error:', error);
    res.status(500).json({ error: 'Internal server error.' });
  };
  app.use(errorHandler);

  return app;
}
