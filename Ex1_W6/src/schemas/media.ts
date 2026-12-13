import { z } from 'zod'
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from '../lib/imageSignature.js'

export const SignRequestSchema = z.object({
  mimeType: z.enum(ALLOWED_IMAGE_TYPES, { error: 'Only image/jpeg, image/png and image/webp are allowed' }),
  size: z
    .number()
    .int()
    .positive({ error: 'File is empty' })
    .max(MAX_IMAGE_BYTES, { error: 'File exceeds the 5MB limit' }),
})

export type SignRequest = z.infer<typeof SignRequestSchema>