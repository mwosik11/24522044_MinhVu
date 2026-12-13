import { Router, type RequestHandler } from 'express'
import { HttpError } from '../lib/httpError.js'
import { currentUser } from '../middleware/requireAuth.js'
import { CreatePostSchema, ListPostsQuerySchema } from '../schemas/post.js'
import type { MediaStorage, PostRepository } from '../types/domain.js'

type PostsRouterDeps = {
  auth: RequestHandler
  storage: MediaStorage
  posts: PostRepository
}

export function createPostsRouter({ auth, storage, posts }: PostsRouterDeps): Router {
  const router = Router()

  router.get('/', async (req, res) => {
    const { limit } = ListPostsQuerySchema.parse(req.query)
    res.json(await posts.listLatest(limit))
  })

  // Step 3 of the direct-upload flow: persist a lightweight pointer to the uploaded object.
  router.post('/', auth, async (req, res) => {
    const user = currentUser(req)
    const { caption, mediaUrl } = CreatePostSchema.parse(req.body)

    const key = storage.keyFromPublicUrl(mediaUrl)
    if (!key || !key.startsWith(`evidence/${user.uid}/`)) {
      throw new HttpError(400, 'FOREIGN_MEDIA_URL', 'mediaUrl must point to an upload signed for this user')
    }
    if (!(await storage.exists(key))) {
      throw new HttpError(400, 'UPLOAD_NOT_FOUND', 'The file has not been uploaded to storage yet')
    }

    const created = await posts.create({
      authorUid: user.uid,
      username: user.name,
      caption,
      mediaUrl,
    })
    res.status(201).json(created)
  })

  return router
}