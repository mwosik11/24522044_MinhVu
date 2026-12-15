import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDemoStep, DEMO_SCRIPT, DemoReplayFeed } from '../../src/feed/demoReplayFeed';
import { parseSeason } from '../../src/domain/schema';
import { losingStreak } from '../../src/domain/streak';

const raw: unknown = JSON.parse(readFileSync(path.resolve('public/data/season.json'), 'utf8'));
const season = parseSeason(raw);

describe('applyDemoStep', () => {
  it('turns the next Man Dan fixture into a live match, scores from Man Dan’s side', () => {
    const live = applyDemoStep(season, { minute: 23, homeGoals: 0, awayGoals: 1, status: 'live' });
    const match = live.matches.find((m) => m.status === 'live');
    expect(match).toBeDefined();
    expect(losingStreak(live.matches, 'man-dan')).toMatchObject({ current: { length: 5 }, provisional: { length: 6 } });
    expect(live.revision).not.toBe(season.revision);
  });

  it('a finished losing step extends the official streak', () => {
    const done = applyDemoStep(season, DEMO_SCRIPT.at(-1) as (typeof DEMO_SCRIPT)[number]);
    expect(losingStreak(done.matches, 'man-dan').current.length).toBe(6);
  });
});

describe('DemoReplayFeed', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('replays the script step by step after loading the base season', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(raw)));
    const feed = new DemoReplayFeed({ url: '/s.json', fetchImpl }, 1_000);
    const unsubscribe = feed.subscribe(() => {});
    await vi.waitFor(() => expect(feed.getSnapshot().status).toBe('ready'));
    expect(feed.getSnapshot().mode).toBe('demo');

    await vi.advanceTimersByTimeAsync(2_000); // minute 23: 0-1
    const s1 = feed.getSnapshot().season;
    expect(s1 && losingStreak(s1.matches, 'man-dan').provisional?.length).toBe(6);

    await vi.advanceTimersByTimeAsync(10_000); // script finished
    const s2 = feed.getSnapshot().season;
    expect(s2 && losingStreak(s2.matches, 'man-dan').current.length).toBe(6);

    unsubscribe();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});