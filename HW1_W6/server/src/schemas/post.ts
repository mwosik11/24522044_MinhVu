import { z } from 'zod';

export const CAPTION_MAX = 500;

/** Body of POST /api/v2/posts. Author identity comes from the verified token, never the body. */
export const CreatePostSchema = z.strictObject({
  caption: z.string().trim().min(1, { error: 'Caption is required' }).max(CAPTION_MAX),
  mediaUrl: z.url({ protocol: /^https$/, error: 'mediaUrl must be an https URL' }),
  clientRequestId: z.uuid({ error: 'clientRequestId must be a UUID' }),
});

export type CreatePostInput = z.infer<typeof CreatePostSchema>;

export const ListPostsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  before: z.iso.datetime().optional(),
});

export type ListPostsQuery = z.infer<typeof ListPostsQuerySchema>;

/** Shape sent to clients over REST and Pusher (ObjectId/Date serialised to strings). */
export interface PostDTO {
  _id: string;
  authorUid: string;
  username: string;
  authorPhotoUrl: string | null;
  caption: string;
  mediaUrl: string;
  clientRequestId: string;
  createdAt: string;
  updatedAt: string;
}