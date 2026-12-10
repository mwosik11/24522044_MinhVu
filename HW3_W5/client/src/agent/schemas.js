import { z } from 'zod'
import { MESSAGE_MAX_LENGTH, ROOM_IDS } from '../constants.js'

// Zod is the single source of truth: it validates the agent input AND generates the WebMCP inputSchema.
export const sendSupportMessageInput = z
  .object({
    roomId: z.enum(ROOM_IDS).describe('Room to post into: "appeal-hub" or "hen-ho".'),
    messageContent: z
      .string()
      .trim()
      .min(1)
      .max(MESSAGE_MAX_LENGTH)
      .describe('Plain-text message (max 1000 characters). It is posted under the signed-in user, marked "via AI agent".'),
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