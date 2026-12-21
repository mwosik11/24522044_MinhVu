import { z } from 'zod';

/** The same runtime contract is used at both the browser and API boundaries. */
export const CreatePostSchema = z.object({
  clientRequestId: z.string().uuid(),
  caption: z.string().trim().min(1, 'Write something before publishing.').max(500),
  mediaUrl: z.string().url().nullable().optional(),
});

export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  clientRequestId: z.string().uuid(),
  caption: z.string(),
  mediaUrl: z.string().url().nullable(),
  createdAt: z.string().datetime(),
});

export const CreatePostResponseSchema = z.object({
  post: PostSchema,
  replayed: z.boolean(),
});

export const PostsResponseSchema = z.array(PostSchema);

export type CreatePostInput = z.infer<typeof CreatePostSchema>;
export type PostRecord = z.infer<typeof PostSchema>;
export type CreatePostResponse = z.infer<typeof CreatePostResponseSchema>;
