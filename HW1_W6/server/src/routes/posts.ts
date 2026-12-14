import { Router, type RequestHandler } from 'express';
import { CreatePostSchema, ListPostsQuerySchema } from '../schemas/post.js';
import { displayNameOf } from '../middleware/requireAuth.js';
import { HttpError } from '../lib/httpError.js';
import type { PostRepository } from '../models/postRepository.js';
import type { MediaSigner } from '../lib/storage.js';
import type { FeedPublisher } from '../lib/publisher.js';

interface PostsDeps {
  repo: PostRepository;
  signer: MediaSigner;
  publisher: FeedPublisher;
  auth: RequestHandler;
}

export function postsRouter(deps: PostsDeps): Router {
  const router = Router();

  /** GET /api/v2/posts?limit=20&before=<ISO date> — public, newest first. */
  router.get('/', async (req, res) => {
    const { limit, before } = ListPostsQuerySchema.parse(req.query);
    const posts = await deps.repo.list({ limit, before: before ? new Date(before) : undefined });
    res.json(posts);
  });

  /** POST /api/v2/posts — commits caption + CDN URL after the direct upload succeeded. */
  router.post('/', deps.auth, async (req, res) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Unauthenticated');

    const input = CreatePostSchema.parse(req.body);

    // Only accept media this server signed for this user: blocks hot-linking
    // arbitrary URLs or another user's uploads into the evidence feed.
    if (!deps.signer.isOwnedMediaUrl(input.mediaUrl, user.uid)) {
      throw new HttpError(400, 'mediaUrl was not issued by /api/v2/media/sign for this user');
    }

    const { post, created } = await deps.repo.create({
      authorUid: user.uid,
      username: displayNameOf(user),
      authorPhotoUrl: user.picture,
      caption: input.caption,
      mediaUrl: input.mediaUrl,
      clientRequestId: input.clientRequestId,
    });

    if (created) await deps.publisher.postInserted(post);
    // 201 for a new post, 200 for an idempotent replay of the same submit
    res.status(created ? 201 : 200).json(post);
  });

  return router;
}