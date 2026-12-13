import multer from 'multer'
import { HttpError } from '../lib/httpError.js'
import { ALLOWED_IMAGE_TYPES } from '../lib/imageSignature.js'

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024

/**
 * Small avatars are proxied through the server (multer >= 2.3.0, memory storage).
 * Large evidence media NEVER takes this path — it uses presigned direct uploads.
 */
export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_BYTES, // stop reading the stream after 2MB
    files: 1,
    fields: 0,
    parts: 1,
  },
  fileFilter: (_req, file, callback) => {
    // First gate: the declared MIME type. The magic-byte check in the route is the real gate.
    if ((ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.mimetype)) {
      callback(null, true)
    } else {
      callback(new HttpError(400, 'UNSUPPORTED_MEDIA_TYPE', 'Avatar must be a JPEG, PNG or WebP image'))
    }
  },
})