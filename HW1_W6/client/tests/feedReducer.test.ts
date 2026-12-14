import { describe, expect, it } from 'vitest';
import { feedReducer, initialFeedState, type FeedState } from '../src/features/feed/feedReducer';
import { makePost } from './fixtures';

const ready = (state: FeedState = initialFeedState, posts = [makePost(), makePost()]) =>
  feedReducer(state, { type: 'LOAD_SUCCESS', posts });

const ids = (s: FeedState) => s.items.map((i) => i.post._id);

describe('feedReducer — load', () => {
  it('stores server posts as confirmed items', () => {
    const posts = [makePost(), makePost()];
    const s = ready(initialFeedState, posts);
    expect(s.status).toBe('ready');
    expect(ids(s)).toEqual(posts.map((p) => p._id));
    expect(s.items.every((i) => i.sync === 'confirmed')).toBe(true);
  });

  it('drops duplicate _id from the server list', () => {
    const p = makePost();
    expect(ready(initialFeedState, [p, p]).items).toHaveLength(1);
  });

  it('keeps unsent local cards on top across a reload', () => {
    const local = makePost({ _id: 'local-1', clientRequestId: 'req-1' });
    let s = feedReducer(ready(), { type: 'OPTIMISTIC_ADD', post: local, previewUrl: 'blob:1' });
    s = ready(s, [makePost()]);
    expect(s.items[0]).toMatchObject({ sync: 'pending', post: { _id: 'local-1' } });
  });

  it('drops a local card on reload when the server already stored it', () => {
    const local = makePost({ _id: 'local-1', clientRequestId: 'req-1' });
    let s = feedReducer(ready(), { type: 'OPTIMISTIC_ADD', post: local, previewUrl: 'blob:1' });
    s = ready(s, [makePost({ clientRequestId: 'req-1' })]);
    expect(s.items.filter((i) => i.post.clientRequestId === 'req-1')).toHaveLength(1);
    expect(s.items.every((i) => i.sync === 'confirmed')).toBe(true);
  });

  it('records load failures', () => {
    const s = feedReducer(initialFeedState, { type: 'LOAD_FAILURE', error: 'HTTP 500' });
    expect(s).toMatchObject({ status: 'error', error: 'HTTP 500' });
  });
});

describe('feedReducer — Pusher delta (REMOTE_INSERTED)', () => {
  it('prepends a new post without refetching', () => {
    const s0 = ready();
    const incoming = makePost();
    const s1 = feedReducer(s0, { type: 'REMOTE_INSERTED', post: incoming });
    expect(ids(s1)).toEqual([incoming._id, ...ids(s0)]);
  });

  it('deduplicates by _id (same event delivered twice)', () => {
    const incoming = makePost();
    let s = feedReducer(ready(), { type: 'REMOTE_INSERTED', post: incoming });
    const before = s;
    s = feedReducer(s, { type: 'REMOTE_INSERTED', post: incoming });
    expect(s.items).toHaveLength(before.items.length);
  });

  it('replaces our own optimistic card in place when the broadcast arrives first', () => {
    const local = makePost({ _id: 'local-x', clientRequestId: 'req-x' });
    let s = feedReducer(ready(), { type: 'OPTIMISTIC_ADD', post: local, previewUrl: 'blob:x' });
    const server = makePost({ clientRequestId: 'req-x' });

    s = feedReducer(s, { type: 'REMOTE_INSERTED', post: server });
    expect(s.items[0]).toEqual({ post: server, sync: 'confirmed' });

    // …and the HTTP response confirming the same post afterwards changes nothing
    const after = feedReducer(s, { type: 'OPTIMISTIC_CONFIRM', clientRequestId: 'req-x', post: server });
    expect(after.items).toEqual(s.items);
  });
});

describe('feedReducer — optimistic lifecycle', () => {
  const local = makePost({ _id: 'local-a', clientRequestId: 'req-a' });

  it('adds a pending card with a local preview at the top', () => {
    const s = feedReducer(ready(), { type: 'OPTIMISTIC_ADD', post: local, previewUrl: 'blob:a' });
    expect(s.items[0]).toEqual({ post: local, sync: 'pending', previewUrl: 'blob:a' });
  });

  it('confirm swaps the card for the server post', () => {
    let s = feedReducer(ready(), { type: 'OPTIMISTIC_ADD', post: local, previewUrl: 'blob:a' });
    const server = makePost({ clientRequestId: 'req-a' });
    s = feedReducer(s, { type: 'OPTIMISTIC_CONFIRM', clientRequestId: 'req-a', post: server });
    expect(s.items[0]).toEqual({ post: server, sync: 'confirmed' });
    expect(s.items.some((i) => i.post._id === 'local-a')).toBe(false);
  });

  it('fail → retry → dismiss', () => {
    let s = feedReducer(ready(), { type: 'OPTIMISTIC_ADD', post: local, previewUrl: 'blob:a' });
    s = feedReducer(s, { type: 'OPTIMISTIC_FAIL', clientRequestId: 'req-a', error: 'HTTP 401' });
    expect(s.items[0]).toMatchObject({ sync: 'failed', errorMessage: 'HTTP 401' });

    s = feedReducer(s, { type: 'OPTIMISTIC_RETRY', clientRequestId: 'req-a' });
    expect(s.items[0]).toEqual({ post: local, sync: 'pending', previewUrl: 'blob:a' });

    s = feedReducer(s, { type: 'OPTIMISTIC_DISMISS', clientRequestId: 'req-a' });
    expect(s.items.some((i) => i.post.clientRequestId === 'req-a')).toBe(false);
  });

  it('never touches confirmed posts that share a clientRequestId', () => {
    const server = makePost({ clientRequestId: 'req-a' });
    const s0 = ready(initialFeedState, [server]);
    const s1 = feedReducer(s0, { type: 'OPTIMISTIC_DISMISS', clientRequestId: 'req-a' });
    expect(s1.items).toHaveLength(1);
  });

  it('is pure: returns new arrays and leaves the input untouched', () => {
    const s0 = ready();
    const snapshot = structuredClone(s0);
    feedReducer(s0, { type: 'REMOTE_INSERTED', post: makePost() });
    expect(s0).toEqual(snapshot);
  });
});