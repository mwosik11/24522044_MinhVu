import { DemoReplayFeed } from './demoReplayFeed';
import { HttpSeasonFeed } from './httpSeasonFeed';
import type { SeasonFeed } from './types';

export interface FeedConfig {
  search: string;
  baseUrl: string;
  pollMs: string | undefined;
  onDataError?: (error: Error) => void;
}

export const DEFAULT_POLL_MS = 30_000;
export const MIN_POLL_MS = 5_000;

export function pollInterval(raw: string | undefined): number {
  const value = Number(raw);
  return Number.isFinite(value) && value >= MIN_POLL_MS ? value : DEFAULT_POLL_MS;
}

/** `?feed=demo` → scripted live replay; otherwise poll the published JSON. */
export function createFeed({ search, baseUrl, pollMs, onDataError }: FeedConfig): SeasonFeed {
  const url = `${baseUrl.replace(/\/?$/, '/')}data/season.json`;
  const common = { url, ...(onDataError ? { onDataError } : {}) };
  if (new URLSearchParams(search).get('feed') === 'demo') return new DemoReplayFeed(common);
  return new HttpSeasonFeed({ ...common, intervalMs: pollInterval(pollMs) });
}