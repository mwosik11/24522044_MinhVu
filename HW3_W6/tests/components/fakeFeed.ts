import { readFileSync } from 'node:fs';
import path from 'node:path';
import { vi } from 'vitest';
import { parseSeason, type Season } from '../../src/domain/schema';
import { initialFeedState, type FeedState, type SeasonFeed } from '../../src/feed/types';

export const realSeason = (): Season => parseSeason(JSON.parse(readFileSync(path.resolve('public/data/season.json'), 'utf8')));

/** Manually driven feed: tests push states and assert what the UI renders. */
export class FakeFeed implements SeasonFeed {
  private state: FeedState = initialFeedState('live');
  private listeners = new Set<() => void>();
  refresh = vi.fn(async () => {});
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getSnapshot = () => this.state;
  get subscribers() {
    return this.listeners.size;
  }
  push(patch: Partial<FeedState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }
  load(season: Season, updatedAt = Date.UTC(2026, 11, 15, 12, 0, 0)) {
    this.push({ status: 'ready', season, updatedAt, error: null, stale: false });
  }
}