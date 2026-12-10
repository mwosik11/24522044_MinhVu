import { z } from 'zod';
import { PLAYERS } from '../models/EvidenceReel.js';

// Keep in sync with client/src/agent/schemas.js (the client validates first, the server is authoritative).
export const appealDraftSchema = z
  .object({
    reelId: z.string().regex(/^[a-f0-9]{24}$/i, 'reelId must be a 24-char hex ObjectId'),
    playerTag: z.enum(PLAYERS),
    appealText: z.string().trim().min(40, 'appealText must be at least 40 characters').max(1200),
    supportingQuote: z.string().trim().max(280).optional().default(''),
    source: z.enum(['agent', 'human']),
    consentedAt: z.iso.datetime(),
  })
  .strict(); // unknown keys are rejected → no hidden fields can be smuggled in