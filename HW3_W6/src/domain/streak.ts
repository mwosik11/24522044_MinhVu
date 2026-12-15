import type { Match } from './schema';
import { byKickoff, finalMatchesOf, involves, outcomeFor, type Outcome } from './results';

export interface StreakRange {
  length: number;
  /** First and last match of the streak (undefined when length is 0) */
  fromMatchId?: string;
  toMatchId?: string;
}

export interface LosingStreak {
  /** Consecutive losses ending with the most recent final match */
  current: StreakRange;
  /** Longest run of consecutive losses this season */
  longest: StreakRange;
  /** Last five final results, oldest → newest */
  form: Outcome[];
  /**
   * If the team is losing a match that is in progress right now, the streak it would reach
   * at full time. Null when no live match or the team is not losing it.
   */
  provisional: { length: number; matchId: string } | null;
}

function range(matches: Match[], start: number, end: number): StreakRange {
  const length = end - start + 1;
  if (length <= 0) return { length: 0 };
  return { length, fromMatchId: (matches[start] as Match).id, toMatchId: (matches[end] as Match).id };
}

/**
 * Losing-streak analysis for one team.
 *
 * Edge rules (each has a regression test):
 *  - only `finished` and `awarded` matches count; scheduled, postponed and abandoned are ignored
 *    (an abandoned match is replayed, it neither extends nor breaks a streak)
 *  - a draw or a win breaks the streak
 *  - input order does not matter; equal kick-offs are ordered by match id
 *  - a live match never changes the official streak, it only produces a provisional value
 */
export function losingStreak(matches: readonly Match[], teamId: string): LosingStreak {
  const played = finalMatchesOf(matches, teamId);
  const outcomes = played.map((m) => outcomeFor(m, teamId));

  let currentStart = played.length;
  for (let i = played.length - 1; i >= 0 && outcomes[i] === 'L'; i -= 1) currentStart = i;
  const current = range(played, currentStart, played.length - 1);

  let longest: StreakRange = { length: 0 };
  let runStart = -1;
  outcomes.forEach((outcome, i) => {
    if (outcome === 'L') {
      if (runStart === -1) runStart = i;
      const candidate = range(played, runStart, i);
      if (candidate.length > longest.length) longest = candidate;
    } else {
      runStart = -1;
    }
  });

  const live = matches.filter((m) => m.status === 'live' && involves(m, teamId)).toSorted(byKickoff).at(-1);
  const provisional = live && outcomeFor(live, teamId) === 'L' ? { length: current.length + 1, matchId: live.id } : null;

  return {
    current,
    longest,
    form: outcomes.slice(-5).filter((o): o is Outcome => o !== null),
    provisional,
  };
}