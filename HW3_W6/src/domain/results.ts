import type { Match } from './schema';

export type Outcome = 'W' | 'D' | 'L';

/** Matches whose score is final and counts in the table: played to the end, or awarded by the league. */
export function isFinal(match: Match): boolean {
  return match.status === 'finished' || match.status === 'awarded';
}

export function involves(match: Match, teamId: string): boolean {
  return match.homeId === teamId || match.awayId === teamId;
}

/** Result from `teamId`'s point of view, or null when the match has no score or the team did not play. */
export function outcomeFor(match: Match, teamId: string): Outcome | null {
  if (!involves(match, teamId) || match.homeGoals === undefined || match.awayGoals === undefined) return null;
  const scored = match.homeId === teamId ? match.homeGoals : match.awayGoals;
  const conceded = match.homeId === teamId ? match.awayGoals : match.homeGoals;
  if (scored > conceded) return 'W';
  if (scored < conceded) return 'L';
  return 'D';
}

export function opponentOf(match: Match, teamId: string): string {
  return match.homeId === teamId ? match.awayId : match.homeId;
}

/**
 * Chronological order. Kick-off alone is not enough: two matches can share a kick-off time
 * (or the JSON can be unsorted), so the id is a deterministic tie-breaker.
 */
export function byKickoff(a: Match, b: Match): number {
  const diff = Date.parse(a.kickoff) - Date.parse(b.kickoff);
  return diff !== 0 ? diff : a.id.localeCompare(b.id);
}

/** Final matches of one team, oldest first. */
export function finalMatchesOf(matches: readonly Match[], teamId: string): Match[] {
  return matches.filter((m) => isFinal(m) && involves(m, teamId)).toSorted(byKickoff);
}