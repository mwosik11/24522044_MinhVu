import type { Match } from '../../src/domain/match.ts'

let sequence = 0

/** Builds a match from a score line such as "0-2"; dates advance one week per call. */
export function match(score: string, overrides: Partial<Match> = {}): Match {
  const [goalsFor = 0, goalsAgainst = 0] = score.split('-').map(Number)
  sequence += 1
  const day = new Date(Date.UTC(2026, 7, 1 + sequence * 7))
  return {
    id: `m${String(sequence).padStart(3, '0')}`,
    kickoff: day.toISOString().slice(0, 10),
    opponent: `Opponent ${String(sequence)}`,
    venue: sequence % 2 === 0 ? 'away' : 'home',
    goalsFor,
    goalsAgainst,
    ...overrides,
  }
}