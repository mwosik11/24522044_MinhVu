import { describe, expect, it } from 'vitest';
import { relegationWatch } from '../../src/domain/relegation';
import { result, season, team } from './fixtures';

// 6 teams, bottom 2 go down: positions 5 (second from bottom) and 6
const teams = ['md', 'a', 'b', 'c', 'd', 'e'].map((id) => team(id, id === 'md' ? 'Man Dan' : `Team ${id}`));
const opts = { focusTeamId: 'md', relegationSpots: 2 };

describe('relegationWatch (2nd-from-bottom delta)', () => {
  it('focus above the drop zone: positive delta to 2nd-from-bottom', () => {
    const s = season(teams, [result('md', 2, 0, 'd', { round: 1 }), result('a', 1, 0, 'e', { round: 1 }), result('b', 1, 0, 'c', { round: 1 })], opts);
    const w = relegationWatch(s);
    expect(w.focus.position).toBeLessThanOrEqual(3);
    expect(w.secondFromBottom.position).toBe(5);
    expect(w.pointsToSecondFromBottom).toBe(3);
    expect(w.safetyPosition).toBe(4);
    expect(w.status).toBe('danger'); // only one win clear of the drop zone
    expect(w.movement).toBeNull(); // first round: no previous table
  });

  it('focus IS second from bottom: delta 0, status relegation', () => {
    const s = season(
      teams,
      [result('a', 1, 0, 'md', { round: 1 }), result('b', 1, 0, 'c', { round: 1 }), result('d', 1, 1, 'e', { round: 1 })],
      opts,
    );
    const w = relegationWatch(s);
    expect(w.focus.position).toBe(5);
    expect(w.secondFromBottom.team.id).toBe('md');
    expect(w.pointsToSecondFromBottom).toBe(0);
    expect(w.status).toBe('relegation');
    expect(w.pointsToSafety).toBeLessThan(0);
  });

  it('focus bottom of the table: negative delta', () => {
    const s = season(teams, [result('a', 3, 0, 'md', { round: 1 }), result('b', 1, 1, 'c', { round: 1 }), result('d', 1, 1, 'e', { round: 1 })], opts);
    const w = relegationWatch(s);
    expect(w.focus.position).toBe(6);
    expect(w.pointsToSecondFromBottom).toBe(-1);
  });

  it('safe when more than one win above the drop zone', () => {
    const s = season(
      teams,
      [
        result('md', 1, 0, 'd', { round: 1 }),
        result('md', 1, 0, 'e', { round: 2 }),
        result('a', 0, 0, 'b', { round: 2 }),
      ],
      opts,
    );
    expect(relegationWatch(s).status).toBe('safe');
  });

  it('reports movement and delta change since the previous round', () => {
    const s = season(
      teams,
      [
        result('md', 1, 0, 'a', { round: 1 }),
        result('b', 1, 0, 'c', { round: 1 }),
        result('d', 1, 0, 'e', { round: 1 }),
        result('a', 4, 0, 'md', { round: 2 }),
        result('c', 2, 0, 'b', { round: 2 }),
        result('e', 1, 0, 'd', { round: 2 }),
      ],
      opts,
    );
    const w = relegationWatch(s);
    expect(w.round).toBe(2);
    expect(w.movement).toBeLessThan(0); // dropped places after the 4-0
    expect(w.deltaChange).not.toBeNull();
  });
});