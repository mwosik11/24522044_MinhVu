import type { Season } from './schema';
import { computeTable, latestCompletedRound, type TableRow } from './standings';

export type ZoneStatus = 'safe' | 'danger' | 'relegation';

export interface RelegationWatch {
  focus: TableRow;
  /** The team currently second from bottom (position N-1) */
  secondFromBottom: TableRow;
  /** Focus points minus second-from-bottom points: > 0 above it, 0 level, < 0 below it */
  pointsToSecondFromBottom: number;
  /** Lowest safe position (N - relegationSpots) */
  safetyPosition: number;
  /** Focus points minus the points of the lowest safe team: < 0 means inside the drop zone */
  pointsToSafety: number;
  /** Focus points minus the points of the highest team in the drop zone (cushion when safe) */
  pointsAboveDropZone: number;
  status: ZoneStatus;
  /** Places gained (+) or lost (−) since the previous completed round; null in round 1 */
  movement: number | null;
  /** Change of `pointsToSecondFromBottom` since the previous round; null in round 1 */
  deltaChange: number | null;
  round: number;
}

/** "Danger" = outside the drop zone but within one win (3 points) of it. */
const DANGER_MARGIN = 3;

function rowOf(table: TableRow[], teamId: string): TableRow {
  const row = table.find((r) => r.team.id === teamId);
  if (!row) throw new Error(`team "${teamId}" is not in the table`);
  return row;
}

function snapshot(table: TableRow[], season: Season) {
  const n = table.length;
  const focus = rowOf(table, season.focusTeamId);
  const secondFromBottom = table[n - 2] as TableRow;
  const safetyPosition = n - season.relegationSpots;
  const safety = table[safetyPosition - 1] as TableRow;
  const firstRelegated = table[safetyPosition] as TableRow;
  return {
    focus,
    secondFromBottom,
    safetyPosition,
    pointsToSecondFromBottom: focus.points - secondFromBottom.points,
    pointsToSafety: focus.points - safety.points,
    pointsAboveDropZone: focus.points - firstRelegated.points,
  };
}

export function relegationWatch(season: Season): RelegationWatch {
  const round = latestCompletedRound(season);
  const now = snapshot(computeTable(season), season);
  const previous = round > 1 ? snapshot(computeTable(season, { throughRound: round - 1 }), season) : null;

  const inZone = now.focus.position > now.safetyPosition;
  const status: ZoneStatus = inZone ? 'relegation' : now.pointsAboveDropZone <= DANGER_MARGIN ? 'danger' : 'safe';

  return {
    ...now,
    status,
    movement: previous ? previous.focus.position - now.focus.position : null,
    deltaChange: previous ? now.pointsToSecondFromBottom - previous.pointsToSecondFromBottom : null,
    round,
  };
}