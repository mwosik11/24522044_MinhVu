import { describe, expect, it } from 'vitest';
import { buildTracker, outcome, rankTable } from '../src/services/tracker.js';
import { LEAGUE } from './fakes.js';

describe('league maths', () => {
  it('awards 3/1/0 points from each side’s perspective', () => {
    expect(outcome(2, 1)).toEqual({ won: 1, drawn: 0, lost: 0, points: 3 });
    expect(outcome(1, 1)).toEqual({ won: 0, drawn: 1, lost: 0, points: 1 });
    expect(outcome(0, 3)).toEqual({ won: 0, drawn: 0, lost: 1, points: 0 });
  });
  it('ranks by points, then goal difference, goals scored and name', () => {
    const base = { played: 3, won: 1, drawn: 0, lost: 2 };
    const table = rankTable([
      { ...base, teamId: 'b', name: 'B', goalsFor: 5, goalsAgainst: 5, points: 3 },
      { ...base, teamId: 'a', name: 'A', goalsFor: 5, goalsAgainst: 5, points: 3 },
      { ...base, teamId: 'c', name: 'C', goalsFor: 6, goalsAgainst: 5, points: 3 },
      { ...base, teamId: 'd', name: 'D', goalsFor: 9, goalsAgainst: 2, points: 4 }
    ]);
    expect(table.map((row) => `${row.position}:${row.teamId}`)).toEqual(['1:d', '2:c', '3:a', '4:b']);
    expect(table[0]?.goalDifference).toBe(7);
  });
});

describe('crisis tracker', () => {
  it('reports the losing streak, the second-from-bottom side and the gap above it', () => {
    const tracker = buildTracker(LEAGUE, { latest: { losingStreak: 5, position: 3, createdAt: new Date('2026-12-20T00:00:00Z') }, previous: { losingStreak: 4, position: 2, createdAt: new Date('2026-12-13T00:00:00Z') } }, null);
    expect(tracker).toMatchObject({ losingStreak: 5, position: 3, positionDelta: -1, pointsAboveSecondFromBottom: 1, relegationZoneSize: 3, updatedAt: '2026-12-20T00:00:00.000Z' });
    expect(tracker.secondFromBottom.teamId).toBe('gamma');
  });
  it('positionDelta is positive after climbing', () => {
    const tracker = buildTracker(LEAGUE, { latest: { losingStreak: 0, position: 3, createdAt: new Date() }, previous: { losingStreak: 2, position: 5, createdAt: new Date() } }, null);
    expect(tracker.positionDelta).toBe(2);
  });
  it('fails loudly when the tracked club or the league is missing', () => {
    expect(() => buildTracker(LEAGUE.filter((t) => t.teamId !== 'man-dan-fc'), { latest: null, previous: null }, null)).toThrow(/seed/);
    expect(() => buildTracker(LEAGUE.slice(0, 2), { latest: null, previous: null }, null)).toThrow(/relegation zone/);
  });
});
