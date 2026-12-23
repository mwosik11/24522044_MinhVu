import { RELEGATION_ZONE_SIZE, TRACKED_TEAM_ID, type TableRow, type Tracker } from '@s3t/contracts';

export interface TeamRecord {
  teamId: string;
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export interface MatchOutcome {
  won: number;
  drawn: number;
  lost: number;
  points: number;
}

/** 3 points for a win, 1 for a draw — from the perspective of the side that scored `goalsFor`. */
export function outcome(goalsFor: number, goalsAgainst: number): MatchOutcome {
  if (goalsFor > goalsAgainst) return { won: 1, drawn: 0, lost: 0, points: 3 };
  if (goalsFor === goalsAgainst) return { won: 0, drawn: 1, lost: 0, points: 1 };
  return { won: 0, drawn: 0, lost: 1, points: 0 };
}

/** League order: points, goal difference, goals scored, then name (stable and deterministic). */
export function rankTable(teams: TeamRecord[]): TableRow[] {
  return [...teams]
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
        b.goalsFor - a.goalsFor ||
        a.name.localeCompare(b.name)
    )
    .map((team, index) => ({
      teamId: team.teamId,
      name: team.name,
      position: index + 1,
      played: team.played,
      won: team.won,
      drawn: team.drawn,
      lost: team.lost,
      goalsFor: team.goalsFor,
      goalsAgainst: team.goalsAgainst,
      goalDifference: team.goalsFor - team.goalsAgainst,
      points: team.points
    }));
}

export interface SnapshotRecord {
  losingStreak: number;
  position: number;
  createdAt: Date;
}

export interface LastMatchRecord {
  matchId: string;
  opponentName: string;
  goalsFor: number;
  goalsAgainst: number;
  playedAt: Date;
}

/**
 * Builds the crisis tracker view: the live table, the losing streak, the position change since the
 * previous snapshot, and the gap to the second-from-bottom side.
 */
export function buildTracker(
  teams: TeamRecord[],
  snapshots: { latest: SnapshotRecord | null; previous: SnapshotRecord | null },
  lastMatch: LastMatchRecord | null,
  now = new Date()
): Tracker {
  if (teams.length < RELEGATION_ZONE_SIZE + 1) throw new Error('The league needs more teams than the relegation zone');
  const table = rankTable(teams);
  const tracked = table.find((row) => row.teamId === TRACKED_TEAM_ID);
  if (!tracked) throw new Error(`${TRACKED_TEAM_ID} is not in the league table: run npm run seed`);
  const secondFromBottom = table[table.length - 2] as TableRow;
  const previousPosition = snapshots.previous?.position ?? snapshots.latest?.position ?? tracked.position;
  return {
    teamId: TRACKED_TEAM_ID,
    teamName: tracked.name,
    losingStreak: snapshots.latest?.losingStreak ?? 0,
    position: tracked.position,
    positionDelta: previousPosition - tracked.position,
    table,
    relegationZoneSize: RELEGATION_ZONE_SIZE,
    secondFromBottom,
    pointsAboveSecondFromBottom: tracked.points - secondFromBottom.points,
    lastMatch: lastMatch ? { ...lastMatch, playedAt: lastMatch.playedAt.toISOString() } : null,
    updatedAt: (snapshots.latest?.createdAt ?? now).toISOString()
  };
}
