import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import helmet from 'helmet';
import { HealthSchema } from '@s3t/contracts';
import { createApiRouter, type ApiRouterDeps } from './routes/api.js';
import { send } from './routes/respond.js';

export interface AppDeps extends ApiRouterDeps {
  corsOrigins: string[];
  trustProxy?: number;
  realtime: 'pusher' | 'log-only';
  onError?: (error: unknown) => void;
}

const REQUEST_ID = /^[A-Za-z0-9._-]{1,100}$/;

export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  if (deps.trustProxy) app.set('trust proxy', deps.trustProxy);
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, crossOriginResourcePolicy: { policy: 'same-site' } }));
  // Granular CORS allow-list; no origin list = no CORS headers at all.
  // sentry-trace + baggage: the web SDK adds them to every API call once VITE_SENTRY_DSN is set (distributed tracing);
  // without them the cross-origin preflight fails and the deployed site cannot reach the API at all.
  app.use(
    cors({
      origin: deps.corsOrigins.length ? deps.corsOrigins : false,
      allowedHeaders: ['Authorization', 'Content-Type', 'X-Request-Id', 'sentry-trace', 'baggage'],
      maxAge: 600
    })
  );
  app.use(express.json({ limit: '32kb' }));
  const requestId: RequestHandler = (req, res, next) => {
    const incoming = req.header('x-request-id');
    req.requestId = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    next();
  };
  app.use(requestId);

  app.get('/api/health', async (_req, res) => {
    const mongoUp = await deps.repository.ping();
    send(res, HealthSchema, { status: mongoUp ? 'ok' : 'degraded', service: 's3t-pulse-api', mongodb: mongoUp ? 'up' : 'down', realtime: deps.realtime }, mongoUp ? 200 : 503);
  });
  app.use('/api', createApiRouter(deps));
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found', requestId: req.requestId });
  });

  // Express 5 forwards rejected async handlers here: 4xx stay 4xx, everything else is a generic 500.
  const errors: ErrorRequestHandler = (error, req, res, _next) => {
    const status = typeof (error as { status?: unknown }).status === 'number' ? (error as { status: number }).status : 500;
    if (status >= 400 && status < 500) {
      const message = status === 413 ? 'Payload too large' : status === 400 && (error as { type?: string }).type === 'entity.parse.failed' ? 'Malformed JSON' : (error as Error).message;
      res.status(status).json({ error: message, requestId: req.requestId });
      return;
    }
    deps.onError?.(error);
    console.error(`[api] ${req.method} ${req.path} failed (${req.requestId}):`, error);
    res.status(500).json({ error: 'Internal server error', requestId: req.requestId });
  };
  app.use(errors);
  return app;
}
