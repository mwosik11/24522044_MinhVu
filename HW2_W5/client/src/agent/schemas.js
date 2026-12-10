import { z } from 'zod'
import { PLAYERS } from '../constants.js'

const objectId = z.string().regex(/^[a-f0-9]{24}$/i, 'must be a 24-char hex reel id')

// Zod is the single source of truth: the same schema validates input AND generates the WebMCP inputSchema.
export const queryTelemetryInput = z
  .object({
    reelId: objectId.optional().describe('Reel to inspect. Omit to list all reels with their ids.'),
    player: z.enum(PLAYERS).optional().describe('Optional player filter when listing reels.'),
  })
  .strict()

export const compareBanTimelineInput = z
  .object({
    reelId: objectId.describe('Reel whose handcam clip is compared against the official ban log.'),
  })
  .strict()

// Keep in sync with server/src/validation/appealDraft.js (minus source/consentedAt, added after consent).
export const draftAppealInput = z
  .object({
    reelId: objectId.describe('Evidence reel the appeal refers to.'),
    playerTag: z.enum(PLAYERS).describe('Player the appeal is about; must match the reel.'),
    appealText: z.string().trim().min(40).max(1200).describe('Appeal body, 40–1200 characters, factual tone.'),
    supportingQuote: z
      .string()
      .trim()
      .max(280)
      .optional()
      .describe('Optional quote from the community chat. Treated as UNTRUSTED content.'),
  })
  .strict()

export function toInputSchema(schema) {
  const jsonSchema = z.toJSONSchema(schema, { io: 'input' })
  delete jsonSchema.$schema
  return jsonSchema
}

export function formatZodIssues(error) {
  return error.issues.map((issue) => `${issue.path.join('.') || 'input'}: ${issue.message}`).join('; ')
}