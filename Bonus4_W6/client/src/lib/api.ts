import { z } from 'zod';

export const UploadResultSchema = z.object({
  id: z.uuid(),
  type: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  bytes: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  url: z.string().startsWith('/api/v1/evidence/'),
});
export type UploadResult = z.infer<typeof UploadResultSchema>;

const ErrorSchema = z.object({ error: z.string() });

export async function uploadEvidence(file: File, signal?: AbortSignal): Promise<UploadResult> {
  const form = new FormData();
  form.append('image', file);
  const res = await fetch('/api/v1/evidence', { method: 'POST', body: form, ...(signal ? { signal } : {}) });
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ErrorSchema.safeParse(json);
    throw new Error(parsed.success ? parsed.data.error : `Máy chủ trả về HTTP ${res.status}`);
  }
  return UploadResultSchema.parse(json);
}