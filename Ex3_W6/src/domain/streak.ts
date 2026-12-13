import { type Match, type Result, resultOf } from './match.ts'

export interface FormEntry {
  id: string
  result: Result
}

export interface StreakReport {
  played: number
  record: Record<Result, number>
  /** Consecutive losses ending with the most recent match. */
  currentLosing: number
  /** Longest run of consecutive losses in the whole season. */
  longestLosing: number
  /** Consecutive matches without a win ending with the most recent match. */
  currentWinless: number
  /** Results of the last five matches, oldest first (ids are React keys). */
  form: FormEntry[]
}

export const FORM_LENGTH = 5

/** Chronological order: kickoff date first, then id so equal dates stay deterministic. */
export function byKickoff(a: Match, b: Match): number {
  return a.kickoff.localeCompare(b.kickoff) || a.id.localeCompare(b.id)
}

export function buildStreakReport(matches: readonly Match[]): StreakReport {
  // Entry order is not match order: a result can be recorded late for an earlier date
  const chronological = matches.toSorted(byKickoff)
  const results = chronological.map(resultOf)

  const record: Record<Result, number> = { W: 0, D: 0, L: 0 }
  let run = 0
  let longestLosing = 0
  for (const result of results) {
    record[result] += 1
    run = result === 'L' ? run + 1 : 0
    longestLosing = Math.max(longestLosing, run)
  }

  return {
    played: results.length,
    record,
    currentLosing: trailingCount(results, (result) => result === 'L'),
    longestLosing,
    currentWinless: trailingCount(results, (result) => result !== 'W'),
    form: chronological.slice(-FORM_LENGTH).map((match) => ({ id: match.id, result: resultOf(match) })),  }
}

function trailingCount(results: readonly Result[], matches: (result: Result) => boolean): number {
  let count = 0
  for (let index = results.length - 1; index >= 0; index -= 1) {
    const result = results[index]
    if (result === undefined || !matches(result)) break
    count += 1
  }
  return count
}