import type { FeedPost } from '../types/post';

export function mergeFeedPost(current: FeedPost[], incoming: FeedPost): FeedPost[] {
  const existingIndex = current.findIndex(
    (post) => post._id === incoming._id || post.clientRequestId === incoming.clientRequestId,
  );

  if (existingIndex < 0) return [incoming, ...current].sort(sortNewestFirst);

  const existing = current[existingIndex]!;
  // Never downgrade: a server-confirmed card beats an outbox copy, which beats an in-flight
  // optimistic copy. Equal ranks take the newer information (e.g. a fresher lastSyncError).
  const selected = rank(incoming) >= rank(existing) ? incoming : existing;
  const next = [...current];
  next[existingIndex] = selected;
  return next.sort(sortNewestFirst);
}

function rank(post: FeedPost): number {
  if (post.syncState !== 'pending') return 2;
  return post.inOutbox ? 1 : 0;
}

function sortNewestFirst(left: FeedPost, right: FeedPost): number {
  return right.createdAt.localeCompare(left.createdAt);
}

/** Removes a card that only ever existed locally (never removes a server-confirmed post). */
export function removeFeedPost(current: FeedPost[], clientRequestId: string): FeedPost[] {
  return current.filter((post) => post.clientRequestId !== clientRequestId || post.syncState === 'synced');
}
