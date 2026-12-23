import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { RequirePermission } from '../middleware/requirePermission.js';
import type { AuditLog } from '../services/auditLog.js';
import { sendValidationError } from './validation.js';

export interface ModerationRouterDeps {
  auditLog: AuditLog;
  authenticate: RequestHandler;
  requirePermission: RequirePermission;
}

const slug = z.string().trim().min(1).max(80).regex(/^[a-z][a-z0-9_.:-]*$/, 'lowercase identifier');
const AuditInput = z.strictObject({
  action: slug,
  targetType: slug,
  targetId: z.string().trim().min(1).max(160),
  details: z.record(z.string(), z.unknown()).refine((value) => JSON.stringify(value).length <= 8_000, 'details too large')
});
const AuditParams = z.object({ targetType: slug, targetId: z.string().min(1).max(160) });
const AuditQuery = z.object({ take: z.coerce.number().int().min(1).max(100).default(50) });

export function createModerationRouter(deps: ModerationRouterDeps): Router {
  const router = Router();
  router.post('/audit', deps.authenticate, deps.requirePermission('moderation:write'), async (req, res) => {
    const parsed = AuditInput.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error, 'Invalid audit event');
    // Actor comes from the verified token + PostgreSQL lookup, never from the request body.
    const event = await deps.auditLog.append({
      ...parsed.data,
      actorId: req.principal!.userId,
      ...(req.requestId ? { requestId: req.requestId } : {})
    });
    res.status(201).json(event);
  });
  router.get('/audit/:targetType/:targetId', deps.authenticate, deps.requirePermission('moderation:audit:read'), async (req, res) => {
    const params = AuditParams.safeParse(req.params);
    if (!params.success) return sendValidationError(res, params.error, 'Invalid audit target');
    const query = AuditQuery.safeParse(req.query);
    if (!query.success) return sendValidationError(res, query.error, 'Invalid query');
    res.json(await deps.auditLog.listForTarget(params.data.targetType, params.data.targetId, query.data.take));
  });
  return router;
}
