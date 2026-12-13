import { z } from 'zod'

export const CreatePostSchema = z.object({
  caption: z
    .string()
    .trim()
    .min(1, { error: 'Caption is required' })
    .max(500, { error: 'Caption must be at most 500 characters' }),
  mediaUrl: z.url({ protocol: /^https$/, error: 'mediaUrl must be an https URL' }),
  // Any other field (authorUid, username, ...) is stripped: identity comes from the token
})

export const ListPostsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
})