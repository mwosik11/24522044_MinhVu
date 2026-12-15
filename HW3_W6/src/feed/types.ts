import type { Season } from '../domain/schema';

export interface FeedState {
  status: 'loading' | 'ready' | 'error';
  season: Season | null;
  /** Epoch ms of the last successful update */
  updatedAt: number | null;
  /** Last failure message; data from an earlier success is kept and shown as stale */
  error: string | null;
  /** True when the visible data may be out of date (last refresh failed) */
  stale: boolean;
  mode: 'live' | 'demo';
}

/** External store consumed with useSyncExternalStore. */
export interface SeasonFeed {
  subscribe(listener: () => void): () => void;
  getSnapshot(): FeedState;
  refresh(): Promise<void>;
}

export const initialFeedState = (mode: FeedState['mode']): FeedState => ({
  status: 'loading',
  season: null,
  updatedAt: null,
  error: null,
  stale: false,
  mode,
});