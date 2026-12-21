import type { PostRecord } from '../../../shared/postContract';

export type Post = PostRecord;

export interface FeedPost extends Post {
  /** Local-only state; never sent to MongoDB. */
  syncState?: 'pending' | 'synced';
  lastSyncError?: string;
  needsAttention?: boolean;
  /** True when the card is backed by an IndexedDB outbox entry (not just an in-flight request). */
  inOutbox?: boolean;
}

export interface QueuedPost {
  clientRequestId: string;
  caption: string;
  mediaUrl: string | null;
  createdAt: string;
  attempts: number;
  lastError: string | null;
  /** Who wrote it on this device (entries of another account are never replayed). */
  authorUid?: string;
  /** Set after a permanent (non-retryable) rejection: never auto-replayed, the user decides. */
  needsAttention?: boolean;
}

export function toPendingFeedPost(item: QueuedPost): FeedPost {
  return {
    _id: `local:${item.clientRequestId}`,
    authorUid: item.authorUid ?? 'local-user',
    clientRequestId: item.clientRequestId,
    caption: item.caption,
    mediaUrl: item.mediaUrl,
    createdAt: item.createdAt,
    syncState: 'pending',
    lastSyncError: item.lastError ?? undefined,
    needsAttention: item.needsAttention ?? false,
    inOutbox: true,
  };
}
