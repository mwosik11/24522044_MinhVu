import { randomUUID } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { RequirePermission } from '../middleware/requirePermission.js';
import { QuotaUnavailableError, type MediaQuota } from '../services/mediaRateLimiter.js';
import type { MediaSigner } from '../services/mediaSigner.js';
import { sendValidationError } from './validation.js';

export interface MediaRouterDeps {
  quota: MediaQuota;
  signer: MediaSigner;
  authenticate: RequestHandler;
  requirePermission: RequirePermission;
  cdnPublicBaseUrl: string;
  signedUrlTtlSeconds: number;
}

const MB = 1024 * 1024;
export const MEDIA_TYPES = {
  'image/jpeg': { extension: 'jpg', maxBytes: 5 * MB },
  'image/png': { extension: 'png', maxBytes: 5 * MB },
  'image/webp': { extension: 'webp', maxBytes: 5 * MB },
  'video/mp4': { extension: 'mp4', maxBytes: 50 * MB },
  'video/webm': { extension: 'webm', maxBytes: 50 * MB }
} as const;
type MediaType = keyof typeof MEDIA_TYPES;

const SignInput = z
  .strictObject({
    mimeType: z.enum(Object.keys(MEDIA_TYPES) as [MediaType, ...MediaType[]]),
    size: z.number().int().positive()
  })
  .refine((value) => value.size <= MEDIA_TYPES[value.mimeType].maxBytes, { path: ['size'], message: 'file too large for this type' });

export function createMediaRouter(deps: MediaRouterDeps): Router {
  const router = Router();
  router.post('/sign', deps.authenticate, deps.requirePermission('media:sign'), async (req, res) => {
    const parsed = SignInput.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, parsed.error, 'Invalid file metadata');

    const uid = req.principal!.firebaseUid;
    let decision;
    try {
      decision = await deps.quota.consume(uid);
    } catch (error) {
      if (error instanceof QuotaUnavailableError) {
        // Fail closed: without the quota store no URL is signed.
        console.error('[media] quota store unavailable:', error.message);
        res.status(503).json({ error: 'Media signing is temporarily unavailable' });
        return;
      }
      throw error;
    }
    res.setHeader('RateLimit-Remaining', String(decision.remaining));
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(Math.ceil(decision.retryAfterMs / 1000)));
      res.status(429).json({ error: 'Media signing rate limit exceeded', retryAfterMs: decision.retryAfterMs });
      return;
    }

    const { mimeType, size } = parsed.data;
    const key = `uploads/${uid}/${randomUUID()}.${MEDIA_TYPES[mimeType].extension}`;
    const uploadUrl = await deps.signer.signPut({ key, mimeType, size, expiresInSeconds: deps.signedUrlTtlSeconds });
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      method: 'PUT',
      uploadUrl,
      headers: { 'Content-Type': mimeType, 'Content-Length': String(size) },
      publicUrl: `${deps.cdnPublicBaseUrl}/${key}`,
      key,
      expiresIn: deps.signedUrlTtlSeconds
    });
  });
  return router;
}
