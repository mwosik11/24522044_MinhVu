import type { Response } from 'express';
import type { z } from 'zod';

/** Consistent 400 body for every rejected payload, without echoing the submitted values back. */
export function sendValidationError(res: Response, error: z.ZodError, message: string): void {
  res.status(400).json({
    error: message,
    issues: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }))
  });
}
