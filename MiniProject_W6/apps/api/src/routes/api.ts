import { randomUUID } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import {
  AddEvidenceInputSchema,
  CreatePostInputSchema,
  CreateReelInputSchema,
  DossierListSchema,
  DossierSchema,
  EvidenceSchema,
  MEDIA_TYPES,
  MediaSignInputSchema,
  MediaSignResultSchema,
  PostListSchema,
  PostSchema,
  RecordMatchInputSchema,
  ReelListSchema,
  ReelSchema,
  SignPetitionResultSchema,
  SlugSchema,
  TrackerSchema,
  z
} from '@s3t/contracts';
import type { PulseRepository } from '../services/repository.js';
import type { MediaSigner } from '../services/mediaSigner.js';
import { parseBody, send } from './respond.js';

export interface ApiRouterDeps {
  repository: PulseRepository;
  requireAuth: RequestHandler;
  requireAdmin: RequestHandler;
  storage: { signer: MediaSigner; cdnPublicBaseUrl: string; ttlSeconds: number } | undefined;
}

const LimitQuery = z.object({ limit: z.coerce.number().int().min(1).max(50).default(20) });
const PetitionId = z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/);

/** requireAuth always runs first on these routes; this makes that dependency explicit and typed. */
function identityOf(req: Parameters<RequestHandler>[0]) {
  if (!req.identity) throw Object.assign(new Error('Sign in required'), { status: 401 });
  return req.identity;
}

export function createApiRouter(deps: ApiRouterDeps): Router {
  const { repository: repo, requireAuth, requireAdmin, storage } = deps;
  const router = Router();

  /** Media in posts/reels must be an object we signed (when storage is configured). */
  const fromOurCdn = (url: string | null) => url === null || !storage || url.startsWith(`${storage.cdnPublicBaseUrl}/`);
  const badLimit: RequestHandler = (req, res, next) => {
    const parsed = LimitQuery.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query', requestId: req.requestId });
      return;
    }
    res.locals['limit'] = parsed.data.limit;
    next();
  };
  const created = (res: Parameters<RequestHandler>[1], isNew: boolean) => {
    if (!isNew) res.setHeader('Idempotent-Replay', 'true');
    return isNew ? 201 : 200;
  };

  // ----- fan reaction feed -----
  router.get('/posts', badLimit, async (_req, res) => send(res, PostListSchema, await repo.listPosts(res.locals['limit'] as number)));
  router.post('/posts', requireAuth, async (req, res) => {
    const input = parseBody(req, res, CreatePostInputSchema);
    if (!input) return;
    if (!fromOurCdn(input.mediaUrl)) {
      res.status(400).json({ error: 'mediaUrl must come from /api/media/sign', requestId: req.requestId });
      return;
    }
    const identity = identityOf(req);
    const result = await repo.createPost({ ...input, authorUid: identity.uid, authorName: identity.name });
    send(res, PostSchema, result.value, created(res, result.created));
  });

  // ----- handcam reels -----
  router.get('/reels', badLimit, async (_req, res) => send(res, ReelListSchema, await repo.listReels(res.locals['limit'] as number)));
  router.post('/reels', requireAuth, async (req, res) => {
    const input = parseBody(req, res, CreateReelInputSchema);
    if (!input) return;
    if (!fromOurCdn(input.videoUrl)) {
      res.status(400).json({ error: 'videoUrl must come from /api/media/sign', requestId: req.requestId });
      return;
    }
    const result = await repo.createReel({ ...input, authorUid: identityOf(req).uid });
    send(res, ReelSchema, result.value, created(res, result.created));
  });

  // ----- Man Dan FC crisis tracker -----
  router.get('/tracker', async (_req, res) => send(res, TrackerSchema, await repo.getTracker()));
  router.post('/tracker/matches', requireAuth, requireAdmin, async (req, res) => {
    const input = parseBody(req, res, RecordMatchInputSchema);
    if (!input) return;
    const result = await repo.recordMatch(input, identityOf(req).uid);
    send(res, TrackerSchema, result.value, created(res, result.created));
  });

  // ----- verified dossiers + petitions -----
  router.get('/dossiers', async (_req, res) => send(res, DossierListSchema, await repo.listDossiers()));
  router.get('/dossiers/:id', async (req, res) => {
    const id = SlugSchema.safeParse(req.params['id']);
    const dossier = id.success ? await repo.getDossier(id.data) : null;
    if (!dossier) {
      res.status(404).json({ error: 'Dossier not found', requestId: req.requestId });
      return;
    }
    send(res, DossierSchema, dossier);
  });
  router.post('/dossiers/:id/evidence', requireAuth, async (req, res) => {
    const id = SlugSchema.safeParse(req.params['id']);
    if (!id.success) {
      res.status(404).json({ error: 'Dossier not found', requestId: req.requestId });
      return;
    }
    const input = parseBody(req, res, AddEvidenceInputSchema);
    if (!input) return;
    const result = await repo.addEvidence(id.data, input, identityOf(req).uid);
    send(res, EvidenceSchema, result.value, created(res, result.created));
  });
  router.post('/petitions/:id/sign', requireAuth, async (req, res) => {
    const id = PetitionId.safeParse(req.params['id']);
    if (!id.success) {
      res.status(404).json({ error: 'Petition not found', requestId: req.requestId });
      return;
    }
    send(res, SignPetitionResultSchema, await repo.signPetition(id.data, identityOf(req).uid));
  });

  // ----- direct signed media: the API never receives file bytes -----
  router.post('/media/sign', requireAuth, async (req, res) => {
    if (!storage) {
      res.status(503).json({ error: 'Media storage is not configured', requestId: req.requestId });
      return;
    }
    const input = parseBody(req, res, MediaSignInputSchema);
    if (!input) return;
    const key = `uploads/${identityOf(req).uid}/${randomUUID()}.${MEDIA_TYPES[input.mimeType].extension}`;
    const uploadUrl = await storage.signer.signPut({ key, mimeType: input.mimeType, size: input.size, expiresInSeconds: storage.ttlSeconds });
    res.setHeader('Cache-Control', 'no-store');
    send(res, MediaSignResultSchema, {
      method: 'PUT',
      uploadUrl,
      headers: { 'Content-Type': input.mimeType, 'Content-Length': String(input.size) },
      publicUrl: `${storage.cdnPublicBaseUrl}/${key}`,
      key,
      expiresIn: storage.ttlSeconds
    });
  });

  return router;
}
