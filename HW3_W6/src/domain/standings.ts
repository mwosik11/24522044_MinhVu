import type { Match, Season, Team } from './schema';
import { isFinal, outcomeFor } from './results';

export interface TableRow {
  position: number;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  deducted: number;
  points: number;
}

export interface TableOptions {
  /** Only count matches of rounds <= this value (table "as it stood" after that round) */
  throughRound?: number;
}

type Totals = Omit<TableRow, 'position'>;

function emptyRow(team: Team): Totals {
  return { team, played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, deducted: 0, points: 0 };
}

function addResult(row: Totals, match: Match): void {
  const outcome = outcomeFor(match, row.team.id);
  if (!outcome || match.homeGoals === undefined || match.awayGoals === undefined) return;
  const home = match.homeId === row.team.id;
  row.played += 1;
  row.goalsFor += home ? match.homeGoals : match.awayGoals;
  row.goalsAgainst += home ? match.awayGoals : match.homeGoals;
  if (outcome === 'W') row.won += 1;
  else if (outcome === 'D') row.drawn += 1;
  else row.lost += 1;
}

/** Head-to-head points among a group of tied teams (mini-league of their mutual matches). */
function headToHeadPoints(group: Totals[], matches: readonly Match[]): Map<string, number> {
  const ids = new Set(group.map((r) => r.team.id));
  const points = new Map<string, number>([...ids].map((id) => [id, 0]));
  for (const match of matches) {
    if (!ids.has(match.homeId) || !ids.has(match.awayId)) continue;
    for (const id of [match.homeId, match.awayId]) {
      const outcome = outcomeFor(match, id);
      points.set(id, (points.get(id) ?? 0) + (outcome === 'W' ? 3 : outcome === 'D' ? 1 : 0));
    }
  }
  return points;
}

/**
 * League table. Ranking: points → goal difference → goals scored → head-to-head points among
 * the teams still level → team name (deterministic last resort instead of a play-off).
 * Point deductions are applied after the totals and can make points negative.
 */
export function computeTable(season: Season, options: TableOptions = {}): TableRow[] {
  const counted = season.matches.filter((m) => isFinal(m) && (options.throughRound === undefined || m.round <= options.throughRound));
  const rows = new Map(season.teams.map((t) => [t.id, emptyRow(t)]));

  for (const match of counted) {
    for (const id of [match.homeId, match.awayId]) {
      const row = rows.get(id);
      if (row) addResult(row, match);
    }
  }
  for (const deduction of season.pointDeductions) {
    const row = rows.get(deduction.teamId);
    if (row) row.deducted += deduction.points;
  }
  for (const row of rows.values()) {
    row.goalDifference = row.goalsFor - row.goalsAgainst;
    row.points = row.won * 3 + row.drawn - row.deducted;
  }

  const primary = (a: Totals, b: Totals) =>
    b.points - a.points || b.goalDifference - a.goalDifference || b.goalsFor - a.goalsFor;

  const sorted = [...rows.values()].sort(primary);
  const result: Totals[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i + 1;
    while (j < sorted.length && primary(sorted[i] as Totals, sorted[j] as Totals) === 0) j += 1;
    const group = sorted.slice(i, j);
    if (group.length > 1) {
      const h2h = headToHeadPoints(group, counted);
      group.sort((a, b) => (h2h.get(b.team.id) ?? 0) - (h2h.get(a.team.id) ?? 0) || a.team.name.localeCompare(b.team.name));
    }
    result.push(...group);
    i = j;
  }
  return result.map((row, index) => ({ position: index + 1, ...row }));
}

/** Highest round that has at least one final match (0 before the season starts). */
export function latestCompletedRound(season: Season): number {
  return season.matches.reduce((max, m) => (isFinal(m) && m.round > max ? m.round : max), 0);
}