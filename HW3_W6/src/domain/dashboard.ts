import type { Match, Reaction, Season, Team } from './schema';
import { byKickoff, finalMatchesOf, involves, opponentOf, outcomeFor, type Outcome } from './results';
import { losingStreak, type LosingStreak } from './streak';
import { computeTable, type TableRow } from './standings';
import { relegationWatch, type RelegationWatch } from './relegation';

export interface ResultLine {
  match: Match;
  opponent: Team;
  home: boolean;
  outcome: Outcome;
  scoreFor: number;
  scoreAgainst: number;
}

export interface Dashboard {
  focusTeam: Team;
  streak: LosingStreak;
  table: TableRow[];
  watch: RelegationWatch;
  recent: ResultLine[];
  liveMatch: Match | null;
  nextMatch: Match | null;
  /** Fan stories of the most recent final match that has any */
  stories: { match: Match; reactions: Reaction[] } | null;
  teamById: Map<string, Team>;
}

/** Everything the screen shows, derived from one validated season snapshot. */
export function buildDashboard(season: Season): Dashboard {
  const teamById = new Map(season.teams.map((t) => [t.id, t]));
  const focusId = season.focusTeamId;
  const focusTeam = teamById.get(focusId) as Team;

  const recent = finalMatchesOf(season.matches, focusId)
    .slice(-5)
    .reverse()
    .map((match): ResultLine => {
      const home = match.homeId === focusId;
      return {
        match,
        opponent: teamById.get(opponentOf(match, focusId)) as Team,
        home,
        outcome: outcomeFor(match, focusId) as Outcome,
        scoreFor: (home ? match.homeGoals : match.awayGoals) ?? 0,
        scoreAgainst: (home ? match.awayGoals : match.homeGoals) ?? 0,
      };
    });

  const upcoming = season.matches.filter((m) => involves(m, focusId)).toSorted(byKickoff);
  const liveMatch = upcoming.find((m) => m.status === 'live') ?? null;
  const nextMatch = upcoming.find((m) => m.status === 'scheduled') ?? null;

  const withStories = finalMatchesOf(season.matches, focusId)
    .reverse()
    .map((match) => ({ match, reactions: season.reactions.filter((r) => r.matchId === match.id).toSorted((a, b) => a.postedAt.localeCompare(b.postedAt)) }))
    .find((entry) => entry.reactions.length > 0);

  return {
    focusTeam,
    streak: losingStreak(season.matches, focusId),
    table: computeTable(season),
    watch: relegationWatch(season),
    recent,
    liveMatch,
    nextMatch,
    stories: withStories ?? null,
    teamById,
  };
}