import { randomUUID } from 'node:crypto'
import { Router, type RequestHandler } from 'express'
import { EXTENSION_BY_TYPE } from '../lib/imageSignature.js'
import { currentUser } from '../middleware/requireAuth.js'
import { SignRequestSchema } from '../schemas/media.js'
import type { MediaStorage } from '../types/domain.js'

type MediaRouterDeps = {
  auth: RequestHandler
  storage: MediaStorage
}

export function createMediaRouter({ auth, storage }: MediaRouterDeps): Router {
  const router = Router()

  // Step 1 of the direct-upload flow: hand out a short-lived, single-object PUT URL.
  router.post('/sign', auth, async (req, res) => {
    const user = currentUser(req)
    const { mimeType, size } = SignRequestSchema.parse(req.body)

    // The server chooses the key: the client can never pick a path or overwrite a file
    const key = `evidence/${user.uid}/${randomUUID()}.${EXTENSION_BY_TYPE[mimeType]}`
    const signed = await storage.signUpload({ key, contentType: mimeType, contentLength: size })

    res.json(signed)
  })

  return router
}