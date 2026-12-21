import { describe, expect, it } from 'vitest';
import type { FeedPost } from '../types/post';
import { mergeFeedPost, removeFeedPost } from './feedMerge';

const pending: FeedPost = {
  _id: 'local:req-1',
  authorUid: 'local-user',
  clientRequestId: 'req-1',
  caption: 'Pending copy',
  mediaUrl: null,
  createdAt: '2026-12-21T10:00:00.000Z',
  syncState: 'pending',
};

const server: FeedPost = {
  ...pending,
  _id: 'mongo-1',
  authorUid: 'user-1',
  caption: 'Server copy',
  syncState: 'synced',
};

describe('feed event reconciliation', () => {
  it('replaces the local optimistic card with the Pusher/server record', () => {
    const result = mergeFeedPost([pending], server);
    expect(result).toHaveLength(1);
    expect(result[0]._id).toBe('mongo-1');
    expect(result[0].syncState).toBe('synced');
  });

  it('does not let a stale offline queue snapshot downgrade a synced card', () => {
    const result = mergeFeedPost([server], pending);
    expect(result).toHaveLength(1);
    expect(result[0].syncState).toBe('synced');
  });
});

describe('feed merge ranking', () => {
  it('an in-flight optimistic copy never hides the outbox copy that carries the error', () => {
    const queued: FeedPost = { ...pending, inOutbox: true, lastSyncError: 'Network unavailable.' };
    const result = mergeFeedPost([queued], pending);
    expect(result[0]).toMatchObject({ inOutbox: true, lastSyncError: 'Network unavailable.' });
  });

  it('Pusher event + POST response for the same request render exactly one card', () => {
    let feed = mergeFeedPost([], pending);
    feed = mergeFeedPost(feed, server); // POST response
    feed = mergeFeedPost(feed, server); // Pusher echo of the same post
    expect(feed).toHaveLength(1);
  });

  it('removeFeedPost drops local-only cards but never a confirmed post', () => {
    expect(removeFeedPost([pending], 'req-1')).toHaveLength(0);
    expect(removeFeedPost([server], 'req-1')).toHaveLength(1);
  });
});
