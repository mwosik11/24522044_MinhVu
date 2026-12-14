import { z } from 'zod';

/** Runtime contract for a post coming from REST or Pusher: untrusted until parsed. */
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string(),
  authorPhotoUrl: z.url().nullable().default(null),
  caption: z.string(),
  mediaUrl: z.url({ protocol: /^https$/ }),
  clientRequestId: z.string().optional(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }).optional(),
});

export type Post = z.infer<typeof PostSchema>;
export const PostListSchema = z.array(PostSchema);

/** Upload credentials from POST /api/v2/media/sign (R2 presigned PUT or Cloudinary signed form). */
export const SignedUploadSchema = z.discriminatedUnion('provider', [
  z.object({
    provider: z.literal('r2'),
    method: z.literal('PUT'),
    uploadUrl: z.url(),
    headers: z.record(z.string(), z.string()),
    publicUrl: z.url(),
    key: z.string(),
    expiresIn: z.number(),
  }),
  z.object({
    provider: z.literal('cloudinary'),
    method: z.literal('POST'),
    uploadUrl: z.url(),
    fields: z.record(z.string(), z.string()),
    expiresIn: z.number(),
  }),
]);

export type SignedUpload = z.infer<typeof SignedUploadSchema>;

/** Sync state of a card in the feed (optimistic UI). */
export type SyncState = 'confirmed' | 'pending' | 'failed';

export interface FeedItem {
  post: Post;
  sync: SyncState;
  /** Local blob: URL shown while the real CDN image is not yet confirmed */
  previewUrl?: string;
  errorMessage?: string;
}