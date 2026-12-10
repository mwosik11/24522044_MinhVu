import { z } from 'zod';

// POST body: identity (uid, name, photo) is NOT accepted from the client — it comes from the verified token.
export const createMessageSchema = z
  .object({
    text: z.string().trim().min(1, 'Message cannot be empty').max(1000, 'Message is limited to 1000 characters'),
    via: z.enum(['human', 'agent']).optional().default('human'),
  })
  .strict();

// GET query: cursor pagination by createdAt
export const historyQuerySchema = z.object({
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(30),
});