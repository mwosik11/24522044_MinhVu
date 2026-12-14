import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { requireAuth, type TokenVerifier } from './middleware/requireAuth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { mediaRouter } from './routes/media.js';
import { postsRouter } from './routes/posts.js';
import type { MediaSigner } from './lib/storage.js';
import type { FeedPublisher } from './lib/publisher.js';
import type { PostRepository } from './models/postRepository.js';

export interface AppDeps {
  verifyToken: TokenVerifier;
  signer: MediaSigner;
  repo: PostRepository;
  publisher: FeedPublisher;
  allowedOrigins: string[];
}

/** Pure composition: no network or DB side effects, so tests can build it freely. */
export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: deps.allowedOrigins,
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );
  // Only small JSON metadata is accepted; media never flows through this server
  app.use(express.json({ limit: '16kb' }));

  const auth = requireAuth(deps.verifyToken);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', storage: deps.signer.provider });
  });
  app.use('/api/v2/media', mediaRouter({ signer: deps.signer, auth }));
  app.use(
    '/api/v2/posts',
    postsRouter({ repo: deps.repo, signer: deps.signer, publisher: deps.publisher, auth }),
  );

  app.use(notFound);
  app.use(errorHandler);
  return app;
}