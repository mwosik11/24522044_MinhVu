import { Router, type RequestHandler } from 'express';
import { CreatePostSchema } from '../../../shared/postContract';
import type { AuthenticatedRequest } from '../middleware/auth';
import type { PostService } from '../services/postService';

export function createPostsRouter(service: PostService, authenticate: RequestHandler): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const posts = await service.list(50);
    res.json(posts);
  });

  router.post('/', authenticate, async (req, res) => {
    const parsed = CreatePostSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid post payload.',
        details: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
      });
      return;
    }

    const authorUid = (req as AuthenticatedRequest).authUser?.uid;
    if (!authorUid) {
      res.status(401).json({ error: 'Authenticated user context is missing.' });
      return;
    }

    const result = await service.create(authorUid, parsed.data);
    res
      .status(result.replayed ? 200 : 201)
      .setHeader('Idempotency-Replayed', String(result.replayed))
      .json(result);
  });

  return router;
}
