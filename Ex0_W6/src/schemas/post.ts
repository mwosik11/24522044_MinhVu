import { z } from 'zod'

// Zod v4: use z.url() / z.iso.datetime() (z.string().url() is deprecated)
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
})

export const PostListSchema = z.array(PostSchema)

export type Post = z.infer<typeof PostSchema>

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

/** Validates values read from the composer's native FormData */
export const NewPostSchema = z.object({
  caption: z
    .string()
    .trim()
    .min(1, { error: 'Please describe the evidence' })
    .max(500, { error: 'Caption must be at most 500 characters' }),
  image: z
    .instanceof(File, { error: 'Please choose an image' })
    .refine((file) => file.size > 0, { error: 'Please choose an image' })
    .refine((file) => (ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type), {
      error: 'Only JPEG, PNG or WebP images are allowed',
    })
    .refine((file) => file.size <= MAX_IMAGE_BYTES, { error: 'Image exceeds 5MB' }),
})

export type NewPostInput = z.infer<typeof NewPostSchema>