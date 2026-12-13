import { randomUUID } from 'node:crypto'
import { Router, type RequestHandler } from 'express'
import { HttpError } from '../lib/httpError.js'
import { detectImageType, EXTENSION_BY_TYPE } from '../lib/imageSignature.js'
import { avatarUpload } from '../middleware/avatarUpload.js'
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

  // auth runs BEFORE multer: anonymous requests are rejected without reading the body
  router.post('/avatar', auth, avatarUpload.single('avatar'), async (req, res) => {
    const user = currentUser(req)
    const file = req.file
    if (!file) throw new HttpError(400, 'FILE_REQUIRED', 'Form field "avatar" must contain an image')

    const detected = detectImageType(file.buffer)
    if (!detected || detected !== file.mimetype) {
      throw new HttpError(400, 'SIGNATURE_MISMATCH', 'File content does not match its declared image type')
    }

    const key = `avatars/${user.uid}/${randomUUID()}.${EXTENSION_BY_TYPE[detected]}`
    const avatarUrl = await storage.putObject({ key, body: file.buffer, contentType: detected })
    res.status(201).json({ avatarUrl })
  })

  return router
}