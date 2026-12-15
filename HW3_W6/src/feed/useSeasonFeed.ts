import { useSyncExternalStore } from 'react';
import type { FeedState, SeasonFeed } from './types';

/** Subscribes a component to a feed; unsubscribing on unmount stops polling. */
export function useSeasonFeed(feed: SeasonFeed): FeedState {
  return useSyncExternalStore(feed.subscribe, feed.getSnapshot, feed.getSnapshot);
}