import { z } from 'zod'

export const VENUES = ['home', 'away'] as const
export type Venue = (typeof VENUES)[number]

export type Result = 'W' | 'D' | 'L'

export const RESULT_LABEL: Record<Result, string> = {
  W: 'Win',
  D: 'Draw',
  L: 'Loss',
}

const goals = z
  .int({ error: 'Goals must be a whole number.' })
  .min(0, { error: 'Goals cannot be negative.' })
  .max(30, { error: 'Goals must be 30 or fewer.' })

/** Fields a person types in when recording a result. */
export const MatchInputSchema = z.object({
  kickoff: z.iso.date({ error: 'Enter the kickoff date.' }),
  opponent: z
    .string()
    .trim()
    .min(1, { error: 'Enter the opponent name.' })
    .max(60, { error: 'Opponent name must be 60 characters or fewer.' }),
  venue: z.enum(VENUES, { error: 'Choose home or away.' }),
  goalsFor: goals,
  goalsAgainst: goals,
})
export type MatchInput = z.infer<typeof MatchInputSchema>

/** A stored match: the input plus a stable id used as the React key. */
export const MatchSchema = MatchInputSchema.extend({
  id: z.string().min(1),
})
export type Match = z.infer<typeof MatchSchema>

export const MatchListSchema = z.array(MatchSchema)

export function resultOf(match: Pick<Match, 'goalsFor' | 'goalsAgainst'>): Result {
  if (match.goalsFor > match.goalsAgainst) return 'W'
  if (match.goalsFor < match.goalsAgainst) return 'L'
  return 'D'
}