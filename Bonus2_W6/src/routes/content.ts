import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { RequirePermission } from '../middleware/requirePermission.js';
import type { ContentRepository, CreateResult } from '../services/contentRepository.js';
import { sendValidationError } from './validation.js';

export interface ContentRouterDeps {
  repository: ContentRepository;
  authenticate: RequestHandler;
  requirePermission: RequirePermission;
  /** Media must come from our own signed uploads, never an arbitrary (javascript:, tracking, ...) URL. */
  cdnPublicBaseUrl: string;
}

const ListQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20) });

export function createContentRouter(deps: ContentRouterDeps): Router {
  const cdnUrl = z
    .url({ protocol: /^https?$/ })
    .max(2_048)
    .refine((value) => value.startsWith(`${deps.cdnPublicBaseUrl}/`), 'must be a URL returned by /api/v2/media/sign');
  const PostInput = z.strictObject({
    username: z.string().trim().min(1).max(80),
    caption: z.string().trim().min(1).max(2_000),
    mediaUrl: cdnUrl,
    clientRequestId: z.uuid()
  });
  const ReelInput = z.strictObject({
    title: z.string().trim().min(1).max(160),
    videoUrl: cdnUrl,
    fps: z.number().min(1).max(240),
    verticalRecoilDeg: z.number().min(-180).max(180),
    clientRequestId: z.uuid()
  });
  const StreakInput = z.strictObject({
    teamId: z.string().trim().min(1).max(64),
    teamName: z.string().trim().min(1).max(120),
    consecutiveLosses: z.number().int().min(0),
    leaguePosition: z.number().int().min(1),
    points: z.number().int().min(0),
    sourceMatchId: z.string().trim().min(1).max(64)
  });

  /** 201 for a new document, 200 + Idempotent-Replay for a retried clientRequestId / sourceMatchId. */
  const sendCreated = (res: Parameters<RequestHandler>[1], result: CreateResult) => {
    if (!result.created) res.setHeader('Idempotent-Replay', 'true');
    res.status(result.created ? 201 : 200).json(result.document);
  };

  const router = Router();
  router.get('/posts', async (req, res) => {
    const query = ListQuery.safeParse(req.query);
    if (!query.success) return sendValidationError(res, query.error, 'Invalid query');
    res.json(await deps.repository.listPosts(query.data.limit));
  });
  router.post('/posts', deps.authenticate, deps.requirePermission('content:create'), async (req, res) => {
    const parsed = PostInput.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error, 'Invalid post payload');
    sendCreated(res, await deps.repository.createPost({ ...parsed.data, authorUid: req.principal!.firebaseUid }));
  });
  router.get('/reels', async (req, res) => {
    const query = ListQuery.safeParse(req.query);
    if (!query.success) return sendValidationError(res, query.error, 'Invalid query');
    res.json(await deps.repository.listReels(query.data.limit));
  });
  router.post('/reels', deps.authenticate, deps.requirePermission('content:create'), async (req, res) => {
    const parsed = ReelInput.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error, 'Invalid reel payload');
    sendCreated(res, await deps.repository.createReel({ ...parsed.data, authorUid: req.principal!.firebaseUid }));
  });
  router.get('/streaks', async (_req, res) => {
    res.json(await deps.repository.listLatestStreaks());
  });
  router.post('/streaks', deps.authenticate, deps.requirePermission('streaks:write'), async (req, res) => {
    const parsed = StreakInput.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error, 'Invalid streak payload');
    sendCreated(res, await deps.repository.recordStreak({ ...parsed.data, recordedByUid: req.principal!.firebaseUid }));
  });
  return router;
}
