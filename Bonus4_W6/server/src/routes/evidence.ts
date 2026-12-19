import { Router, type ErrorRequestHandler } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { EvidenceStore } from '../lib/evidenceStore.js';
import { extensionOf, IMAGE_EXTENSIONS, sniffImage } from '../security/magicBytes.js';
import { UPLOADED_FILE_CSP } from '../security/headers.js';

const IdParam = z.object({ id: z.uuid() });

export interface EvidenceRouterOptions {
  store: EvidenceStore;
  maxBytes: number;
  /** Uploads per minute per client IP */
  uploadsPerMinute?: number;
}

/**
 * POST /api/v1/evidence (multipart, field "image")
 *   1. multer keeps the file in memory with hard limits (1 file, maxBytes, no extra fields)
 *   2. sniffImage() classifies the BYTES; the declared mimetype and extension must agree with it
 *   3. stored with its sha256; the response never echoes the client's file name
 * GET /api/v1/evidence/:id serves the bytes with the sniffed type, nosniff and a sandbox CSP.
 */
export function evidenceRouter({ store, maxBytes, uploadsPerMinute = 20 }: EvidenceRouterOptions): Router {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1, fields: 2, parts: 3, fieldNameSize: 50 },
  });

  router.post(
    '/',
    rateLimit({ windowMs: 60_000, limit: uploadsPerMinute, standardHeaders: 'draft-8', legacyHeaders: false }),
    upload.single('image'),
    (req, res) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Attach an image in the "image" field' });
        return;
      }
      const sniffed = sniffImage(file.buffer);
      if (!sniffed.ok) {
        res.status(415).json({ error: `Rejected: ${sniffed.reason}` });
        return;
      }
      // Declared metadata is only cross-checked, never trusted
      if (file.mimetype !== sniffed.type) {
        res.status(415).json({ error: `Rejected: declared ${file.mimetype || 'no type'} but the bytes are ${sniffed.type}` });
        return;
      }
      const ext = extensionOf(file.originalname);
      if (!IMAGE_EXTENSIONS[sniffed.type].includes(ext)) {
        res.status(415).json({ error: `Rejected: extension ".${ext}" does not match ${sniffed.type}` });
        return;
      }
      const item = store.add({ type: sniffed.type, bytes: file.buffer, width: sniffed.width, height: sniffed.height });
      res.status(201).json({
        id: item.id,
        type: item.type,
        bytes: item.bytes.length,
        width: item.width,
        height: item.height,
        sha256: item.sha256,
        url: `/api/v1/evidence/${item.id}`,
      });
    },
  );

  router.get('/:id', (req, res) => {
    const params = IdParam.safeParse(req.params);
    const item = params.success ? store.get(params.data.id) : undefined;
    if (!item) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.set({
      'Content-Type': item.type,
      'Content-Length': String(item.bytes.length),
      'Content-Security-Policy': UPLOADED_FILE_CSP,
      'Content-Disposition': `inline; filename="${item.id}.${IMAGE_EXTENSIONS[item.type][0]}"`,
      'Cache-Control': 'private, max-age=300',
    });
    res.end(item.bytes);
  });

  const multerErrors: ErrorRequestHandler = (err, _req, res, next) => {
    if (err instanceof multer.MulterError) {
      const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      res.status(status).json({ error: status === 413 ? `File larger than ${maxBytes} bytes` : `Upload rejected: ${err.code}` });
      return;
    }
    next(err);
  };
  router.use(multerErrors);
  return router;
}