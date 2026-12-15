import { describe, expect, it } from 'vitest';
import { computeTable, latestCompletedRound } from '../../src/domain/standings';
import { fixture, result, season, team } from './fixtures';

const [A, B, C, D] = [team('a', 'Alpha'), team('b', 'Bravo'), team('c', 'Charlie'), team('d', 'Delta')];
const teams = [A, B, C, D];
const order = (rows: ReturnType<typeof computeTable>) => rows.map((r) => r.team.id);

describe('computeTable', () => {
  it('awards 3/1/0 points and tracks goals', () => {
    const rows = computeTable(season(teams, [result('a', 2, 0, 'b'), result('c', 1, 1, 'd')]));
    expect(rows[0]).toMatchObject({ position: 1, team: A, played: 1, won: 1, goalsFor: 2, goalsAgainst: 0, goalDifference: 2, points: 3 });
    expect(rows.find((r) => r.team.id === 'c')).toMatchObject({ drawn: 1, points: 1 });
    expect(rows.at(-1)).toMatchObject({ team: B, lost: 1, points: 0 });
  });

  it('includes teams that have not played yet', () => {
    expect(computeTable(season(teams, [])).map((r) => r.played)).toEqual([0, 0, 0, 0]);
  });

  it('ignores scheduled, postponed, abandoned and live matches; counts awarded', () => {
    const rows = computeTable(
      season(teams, [
        fixture('a', 'b'),
        fixture('a', 'c', { status: 'postponed' }),
        fixture('a', 'd', { status: 'abandoned' }),
        fixture('b', 'c', { status: 'live', homeGoals: 3, awayGoals: 0 }),
        result('d', 3, 0, 'c', { status: 'awarded' }),
      ]),
    );
    expect(rows.reduce((sum, r) => sum + r.played, 0)).toBe(2);
    expect(rows[0]?.team).toEqual(D);
  });

  it('ranks by points, then goal difference, then goals scored', () => {
    const rows = computeTable(
      season(teams, [result('a', 1, 0, 'd'), result('b', 3, 2, 'd'), result('c', 2, 1, 'd')]),
    );
    // all on 3 points, all GD +1: goals scored decides
    expect(order(rows)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('uses head-to-head points when points, GD and goals are level', () => {
    // a and b: 3 pts, GD 0, GF 1 each; b beat a head-to-head
    const rows = computeTable(season(teams, [result('b', 1, 0, 'a'), result('a', 1, 0, 'c'), result('d', 1, 0, 'b')]));
    const ab = order(rows).filter((id) => id === 'a' || id === 'b');
    expect(ab).toEqual(['b', 'a']);
  });

  it('falls back to team name for a fully level pair (deterministic, no coin toss)', () => {
    const rows = computeTable(season([team('z', 'Zulu'), team('y', 'Yankee')], []));
    expect(order(rows)).toEqual(['y', 'z']);
  });

  it('applies point deductions, even below zero', () => {
    const rows = computeTable(
      season(teams, [result('a', 1, 0, 'b')], { pointDeductions: [{ teamId: 'a', points: 6, reason: 'test' }] }),
    );
    const alpha = rows.find((r) => r.team.id === 'a');
    expect(alpha).toMatchObject({ points: -3, deducted: 6, position: 4 });
  });

  it('can rebuild the table as it stood after an earlier round', () => {
    const s = season(teams, [result('a', 1, 0, 'b', { round: 1 }), result('b', 4, 0, 'a', { round: 2 })]);
    expect(computeTable(s, { throughRound: 1 })[0]?.team).toEqual(A);
    expect(computeTable(s)[0]?.team).toEqual(B);
    expect(latestCompletedRound(s)).toBe(2);
    expect(latestCompletedRound(season(teams, [fixture('a', 'b', { round: 5 })]))).toBe(0);
  });
});