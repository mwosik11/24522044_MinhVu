import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseSeason, SeasonDataError } from '../../src/domain/schema';
import { losingStreak } from '../../src/domain/streak';
import { relegationWatch } from '../../src/domain/relegation';
import { buildSeason } from '../../scripts/generate-season';
import { fixture, result, season, team } from './fixtures';

const teams = [team('a'), team('b'), team('c'), team('d')];

describe('parseSeason', () => {
  it('accepts a valid season', () => {
    expect(parseSeason(season(teams, [result('a', 1, 0, 'b')])).teams).toHaveLength(4);
  });

  it.each([
    ['a team playing itself', season(teams, [result('a', 1, 0, 'a')])],
    ['finished without score', season(teams, [fixture('a', 'b', { status: 'finished' })])],
    ['scheduled with a score', season(teams, [fixture('a', 'b', { homeGoals: 1, awayGoals: 0 })])],
    ['unknown team', season(teams, [result('a', 1, 0, 'zz')])],
    ['unknown focus team', season(teams, [], { focusTeamId: 'zz' })],
    ['duplicate match ids', season(teams, [result('a', 1, 0, 'b', { id: 'x' }), result('c', 1, 0, 'd', { id: 'x' })])],
    ['relegation spots >= teams', season(teams, [], { relegationSpots: 4 })],
    ['negative goals', season(teams, [result('a', -1, 0, 'b')])],
  ])('rejects %s with a readable error', (_label, data) => {
    expect(() => parseSeason(data)).toThrow(SeasonDataError);
  });

  it('rejects non-objects', () => {
    expect(() => parseSeason('<html>404</html>')).toThrow(/Season data is invalid/);
  });
});

describe('published dataset (public/data/season.json)', () => {
  const published = parseSeason(JSON.parse(readFileSync(path.resolve('public/data/season.json'), 'utf8')));

  it('is exactly what the deterministic generator produces', () => {
    expect(published).toEqual(buildSeason());
  });

  it('tells the crisis story the UI and E2E tests rely on', () => {
    expect(losingStreak(published.matches, 'man-dan').current.length).toBe(5);
    const watch = relegationWatch(published);
    expect(watch.focus.position).toBe(18);
    expect(watch.secondFromBottom.team.id).toBe('pho-hien');
    expect(watch.pointsToSecondFromBottom).toBe(3);
  });

  it('contains the irregular statuses the domain must survive', () => {
    const statuses = new Set(published.matches.map((m) => m.status));
    for (const s of ['finished', 'scheduled', 'awarded', 'postponed', 'abandoned']) expect(statuses).toContain(s);
  });
});