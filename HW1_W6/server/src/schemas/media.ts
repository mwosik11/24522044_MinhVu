import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export const EXTENSION_BY_MIME: Record<AllowedMimeType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Body of POST /api/v2/media/sign — metadata only, never the binary. */
export const SignRequestSchema = z.strictObject({
  mimeType: z.enum(ALLOWED_MIME_TYPES, {
    error: 'mimeType must be image/jpeg, image/png or image/webp',
  }),
  size: z
    .number()
    .int()
    .positive()
    .max(MAX_UPLOAD_BYTES, { error: 'File exceeds the 5MB limit' }),
});

export type SignRequest = z.infer<typeof SignRequestSchema>;