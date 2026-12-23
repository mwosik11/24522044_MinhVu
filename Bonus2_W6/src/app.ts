import { randomUUID } from 'node:crypto';
import cors from 'cors';
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import { createRequirePermission } from './middleware/requirePermission.js';
import { createContentRouter } from './routes/content.js';
import { createMediaRouter } from './routes/media.js';
import { createModerationRouter } from './routes/moderation.js';
import type { AuditLog } from './services/auditLog.js';
import type { ContentRepository } from './services/contentRepository.js';
import type { MediaQuota } from './services/mediaRateLimiter.js';
import type { MediaSigner } from './services/mediaSigner.js';
import type { RbacService } from './services/rbac.js';

export const API_PREFIX = '/api/v2';

export type DependencyHealth = Record<string, 'up' | 'down' | 'disabled'>;

export interface AppDeps {
  authenticate: RequestHandler;
  rbac: RbacService;
  contentRepository: ContentRepository;
  auditLog: AuditLog;
  mediaQuota: MediaQuota;
  mediaSigner: MediaSigner;
  corsOrigins: string[];
  cdnPublicBaseUrl: string;
  signedUrlTtlSeconds: number;
  health?: () => Promise<DependencyHealth>;
}

const REQUEST_ID = /^[A-Za-z0-9._-]{1,100}$/;

export function createApp(deps: AppDeps): express.Express {
  const app = express();
  app.disable('x-powered-by');
  // Deny-by-default CORS: only an explicit allow-list gets CORS headers.
  app.use(cors({ origin: deps.corsOrigins.length > 0 ? deps.corsOrigins : false }));
  app.use(express.json({ limit: '64kb' }));
  app.use((req, res, next) => {
    const incoming = req.header('x-request-id');
    req.requestId = incoming && REQUEST_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    next();
  });

  app.get('/healthz', async (_req, res) => {
    const dependencies = deps.health ? await deps.health() : {};
    const ok = Object.values(dependencies).every((state) => state !== 'down');
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'degraded', service: 'lab6-bonus2-polyglot', dependencies });
  });

  const requirePermission = createRequirePermission(deps.rbac);
  const shared = { authenticate: deps.authenticate, requirePermission };
  app.use(API_PREFIX, createContentRouter({ ...shared, repository: deps.contentRepository, cdnPublicBaseUrl: deps.cdnPublicBaseUrl }));
  app.use(`${API_PREFIX}/moderation`, createModerationRouter({ ...shared, auditLog: deps.auditLog }));
  app.use(
    `${API_PREFIX}/media`,
    createMediaRouter({
      ...shared,
      quota: deps.mediaQuota,
      signer: deps.mediaSigner,
      cdnPublicBaseUrl: deps.cdnPublicBaseUrl,
      signedUrlTtlSeconds: deps.signedUrlTtlSeconds
    })
  );

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Express 5 forwards rejected async handlers here.
  const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
    const status = (error as { status?: unknown }).status;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      res.status(status).json({ error: status === 413 ? 'Payload too large' : 'Malformed request' });
      return;
    }
    console.error(`[api] ${req.method} ${req.path} failed (request ${req.requestId}):`, error);
    res.status(500).json({ error: 'Internal server error', requestId: req.requestId });
  };
  app.use(errorHandler);
  return app;
}
