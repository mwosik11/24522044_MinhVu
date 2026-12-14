import { Router, type RequestHandler } from 'express';
import { SignRequestSchema } from '../schemas/media.js';
import { HttpError } from '../lib/httpError.js';
import type { MediaSigner } from '../lib/storage.js';

/**
 * POST /api/v2/media/sign
 * Body: { mimeType, size } → short-lived upload credentials.
 * The binary itself never touches this server.
 */
export function mediaRouter(deps: { signer: MediaSigner; auth: RequestHandler }): Router {
  const router = Router();

  router.post('/sign', deps.auth, async (req, res) => {
    const user = req.user;
    if (!user) throw new HttpError(401, 'Unauthenticated');

    const { mimeType, size } = SignRequestSchema.parse(req.body);
    const upload = await deps.signer.sign({ uid: user.uid, mimeType, size });

    res.set('Cache-Control', 'no-store').json(upload);
  });

  return router;
}