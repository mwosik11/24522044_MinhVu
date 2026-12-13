import cors from 'cors'
import express, { type Express } from 'express'
import { errorHandler, notFound } from './middleware/errorHandler.js'
import { requireAuth } from './middleware/requireAuth.js'
import { createMediaRouter } from './routes/media.js'
import { createPostsRouter } from './routes/posts.js'
import type { MediaStorage, PostRepository, TokenVerifier } from './types/domain.js'

/** Every external system is injected, so tests run without Firebase, R2 or MongoDB. */
export type AppDeps = {
  corsOrigin: string
  verifyToken: TokenVerifier
  storage: MediaStorage
  posts: PostRepository
}

export function createApp(deps: AppDeps): Express {
  const app = express()

  app.disable('x-powered-by')
  app.use(cors({ origin: deps.corsOrigin }))
  // JSON metadata only — image binaries never pass through this server
  app.use(express.json({ limit: '16kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  const auth = requireAuth(deps.verifyToken)
  app.use('/api/v2/media', createMediaRouter({ auth, storage: deps.storage }))
  app.use('/api/v2/posts', createPostsRouter({ auth, storage: deps.storage, posts: deps.posts }))

  app.use(notFound)
  app.use(errorHandler)
  return app
}