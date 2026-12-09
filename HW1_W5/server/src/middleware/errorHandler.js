import mongoose from 'mongoose';

export function notFound(req, res) {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
}

// Express 5 forwards rejected promises from async handlers here automatically —
// no manual try/catch + next(err) is needed in route handlers.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `Invalid value for "${err.path}"` });
  }
  if (err instanceof mongoose.Error.ValidationError) {
    return res.status(422).json({ error: err.message });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ error: 'Duplicate key', code: 'E11000' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON body' });
  }
  console.error('[api] unhandled error:', err);
  return res.status(500).json({ error: 'Internal Server Error' });
}