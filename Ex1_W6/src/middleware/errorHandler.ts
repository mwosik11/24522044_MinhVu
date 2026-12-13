import type { ErrorRequestHandler, RequestHandler } from 'express'
import multer from 'multer'
import { ZodError, z } from 'zod'
import { HttpError } from '../lib/httpError.js'

type BodyParserError = Error & { type: string; status: number }

function isBodyParserError(err: unknown): err is BodyParserError {
  return err instanceof Error && 'type' in err && 'status' in err && typeof err.status === 'number'
}

export const notFound: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } })
}

// Express 5 forwards rejected promises from async handlers here automatically —
// no try/catch + next(err) boilerplate in routes.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'Invalid request', details: z.flattenError(err).fieldErrors },
    })
    return
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: { code: err.code, message: err.message } })
    return
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } })
    return
  }

  if (isBodyParserError(err)) {
    res.status(err.status).json({ error: { code: err.type, message: 'Malformed request body' } })
    return
  }

  console.error('[api] Unhandled error:', err)
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
}