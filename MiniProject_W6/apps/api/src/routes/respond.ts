import type { Request, Response } from 'express';
import { toIssues, type z } from '@s3t/contracts';

/** Every response body goes through its contract: a server bug can never leak an off-contract payload. */
export function send<S extends z.ZodType>(res: Response, schema: S, data: z.input<S>, status = 200): void {
  res.status(status).json(schema.parse(data));
}

export function parseBody<S extends z.ZodType>(req: Request, res: Response, schema: S): z.output<S> | undefined {
  const result = schema.safeParse(req.body);
  if (result.success) return result.data;
  res.status(400).json({ error: 'Invalid request body', issues: toIssues(result.error), requestId: req.requestId });
  return undefined;
}
