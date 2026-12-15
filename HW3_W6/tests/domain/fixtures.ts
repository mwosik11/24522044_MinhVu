import type { Match, Season, Team } from '../../src/domain/schema';

export const team = (id: string, name = id.toUpperCase()): Team => ({ id, name, shortName: `${id}XX`.slice(0, 3).toUpperCase() });

let day = 0;
/** A final match `home x-y away` one day after the previous one (unless kickoff is given). */
export function result(homeId: string, homeGoals: number, awayGoals: number, awayId: string, extra: Partial<Match> = {}): Match {
  day += 1;
  return {
    id: extra.id ?? `m${String(day).padStart(3, '0')}`,
    round: extra.round ?? day,
    kickoff: extra.kickoff ?? new Date(Date.UTC(2026, 7, 1) + day * 86_400_000).toISOString(),
    homeId,
    awayId,
    status: 'finished',
    homeGoals,
    awayGoals,
    ...extra,
  };
}

export function fixture(homeId: string, awayId: string, extra: Partial<Match> = {}): Match {
  day += 1;
  return {
    id: extra.id ?? `m${String(day).padStart(3, '0')}`,
    round: extra.round ?? day,
    kickoff: extra.kickoff ?? new Date(Date.UTC(2026, 7, 1) + day * 86_400_000).toISOString(),
    homeId,
    awayId,
    status: 'scheduled',
    ...extra,
  };
}

export function season(teams: Team[], matches: Match[], overrides: Partial<Season> = {}): Season {
  return {
    revision: 'test',
    league: 'Test League',
    season: '2026-27',
    focusTeamId: teams[0]?.id ?? 'a',
    relegationSpots: 1,
    teams,
    matches,
    reactions: [],
    pointDeductions: [],
    ...overrides,
  };
}