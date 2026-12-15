import { describe, expect, it } from 'vitest';
import { losingStreak } from '../../src/domain/streak';
import { fixture, result } from './fixtures';

const MD = 'man-dan';

describe('losingStreak — edge regressions', () => {
  it('is 0 with no matches, or only fixtures', () => {
    expect(losingStreak([], MD).current.length).toBe(0);
    expect(losingStreak([fixture(MD, 'x')], MD)).toMatchObject({ current: { length: 0 }, longest: { length: 0 }, form: [] });
  });

  it('counts consecutive losses ending with the latest match, home and away', () => {
    const ms = [result(MD, 2, 0, 'a'), result('b', 1, 0, MD), result(MD, 0, 3, 'c'), result('d', 2, 1, MD)];
    const s = losingStreak(ms, MD);
    expect(s.current).toEqual({ length: 3, fromMatchId: ms[1]?.id, toMatchId: ms[3]?.id });
  });

  it('a draw breaks the streak (0-0 is not a loss)', () => {
    expect(losingStreak([result(MD, 0, 1, 'a'), result(MD, 0, 0, 'b')], MD).current.length).toBe(0);
  });

  it('a win in the latest match resets the current streak but keeps the longest', () => {
    const ms = [result(MD, 0, 1, 'a'), result(MD, 0, 1, 'b'), result(MD, 0, 1, 'c'), result(MD, 1, 0, 'd')];
    const s = losingStreak(ms, MD);
    expect(s.current.length).toBe(0);
    expect(s.longest).toEqual({ length: 3, fromMatchId: ms[0]?.id, toMatchId: ms[2]?.id });
  });

  it('every match lost: current equals longest equals matches played', () => {
    const ms = Array.from({ length: 7 }, (_, i) => result(MD, 0, 1, `t${i}`));
    const s = losingStreak(ms, MD);
    expect(s.current.length).toBe(7);
    expect(s.longest.length).toBe(7);
  });

  it('postponed, scheduled and abandoned matches neither extend nor break a streak', () => {
    const ms = [
      result(MD, 0, 2, 'a'),
      fixture(MD, 'b', { status: 'postponed' }),
      fixture(MD, 'c', { status: 'abandoned' }),
      result(MD, 1, 2, 'd'),
      fixture(MD, 'e'),
    ];
    expect(losingStreak(ms, MD).current.length).toBe(2);
  });

  it('an awarded (forfeit) defeat counts as a loss', () => {
    const ms = [result(MD, 0, 1, 'a'), result(MD, 0, 3, 'b', { status: 'awarded' })];
    expect(losingStreak(ms, MD).current.length).toBe(2);
  });

  it('input order does not matter (feed may arrive unsorted)', () => {
    const ms = [result(MD, 3, 0, 'a'), result(MD, 0, 1, 'b'), result(MD, 0, 1, 'c')];
    const shuffled = [ms[2], ms[0], ms[1]].filter((m) => m !== undefined);
    expect(losingStreak(shuffled, MD).current.length).toBe(2);
  });

  it('equal kick-off times are ordered by match id, deterministically', () => {
    const kickoff = '2026-09-01T12:00:00Z';
    const win = result(MD, 1, 0, 'a', { id: 'z-last', kickoff });
    const loss = result(MD, 0, 1, 'b', { id: 'a-first', kickoff });
    expect(losingStreak([win, loss], MD).current.length).toBe(0);
    expect(losingStreak([loss, win], MD).current.length).toBe(0);
  });

  it('ignores matches of other teams', () => {
    const ms = [result(MD, 0, 1, 'a'), result('x', 5, 0, 'y'), result(MD, 0, 1, 'b')];
    expect(losingStreak(ms, MD).current.length).toBe(2);
  });

  it('form lists the last five results, oldest first', () => {
    const ms = [
      result(MD, 1, 0, 'a'),
      result(MD, 1, 1, 'b'),
      result(MD, 0, 1, 'c'),
      result(MD, 2, 0, 'd'),
      result(MD, 0, 0, 'e'),
      result(MD, 0, 4, 'f'),
    ];
    expect(losingStreak(ms, MD).form).toEqual(['D', 'L', 'W', 'D', 'L']);
  });

  describe('live match (provisional)', () => {
    it('losing a live match gives a provisional streak of current + 1, official value unchanged', () => {
      const live = fixture(MD, 'b', { status: 'live', homeGoals: 0, awayGoals: 1, minute: 70 });
      const s = losingStreak([result(MD, 0, 1, 'a'), live], MD);
      expect(s.current.length).toBe(1);
      expect(s.provisional).toEqual({ length: 2, matchId: live.id });
    });

    it('drawing or winning a live match gives no provisional streak', () => {
      const draw = fixture(MD, 'b', { status: 'live', homeGoals: 1, awayGoals: 1 });
      expect(losingStreak([result(MD, 0, 1, 'a'), draw], MD).provisional).toBeNull();
    });

    it('a live loss after a win starts a provisional streak of 1', () => {
      const live = fixture('b', MD, { status: 'live', homeGoals: 2, awayGoals: 0 });
      expect(losingStreak([result(MD, 1, 0, 'a'), live], MD).provisional?.length).toBe(1);
    });
  });
});