import type { CreatePostInput, PostRecord } from '../../../shared/postContract';
import type { QueuedPost } from '../types/post';

export interface DrainOptions {
  entries: QueuedPost[];
  send: (input: CreatePostInput) => Promise<{ post: PostRecord; replayed: boolean }>;
  isRetryable: (error: unknown) => boolean;
  onSynced: (entry: QueuedPost, post: PostRecord) => Promise<void> | void;
  onFailure: (entry: QueuedPost, message: string, retryable: boolean) => Promise<void> | void;
}

export interface DrainResult {
  synced: number;
  needsAttention: number;
  /** A transient failure (offline, timeout, 5xx, 429) stopped the drain; the rest stay queued. */
  pausedByTransientError: string | null;
}

export function toCreateInput(entry: QueuedPost): CreatePostInput {
  return { clientRequestId: entry.clientRequestId, caption: entry.caption, mediaUrl: entry.mediaUrl };
}

/**
 * Replays the IndexedDB outbox oldest-first, always with the ORIGINAL clientRequestId so a
 * retry after an ambiguous timeout is answered by the server's idempotent replay (HTTP 200)
 * instead of creating a second post.
 *
 * - transient error  → stop: the network/server is unhealthy, keep order, don't hammer it.
 * - permanent error  → mark that entry "needs attention" and CONTINUE: one poisoned entry
 *   (e.g. 409 key reused with another payload) must not block every post queued after it.
 */
export async function drainOutbox({ entries, send, isRetryable, onSynced, onFailure }: DrainOptions): Promise<DrainResult> {
  const result: DrainResult = { synced: 0, needsAttention: 0, pausedByTransientError: null };
  for (const entry of entries) {
    if (entry.needsAttention) {
      result.needsAttention += 1;
      continue; // waits for an explicit user decision (retry or discard)
    }
    try {
      const { post } = await send(toCreateInput(entry));
      await onSynced(entry, post);
      result.synced += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown synchronization error.';
      const retryable = isRetryable(error);
      await onFailure(entry, message, retryable);
      if (retryable) {
        result.pausedByTransientError = message;
        break;
      }
      result.needsAttention += 1;
    }
  }
  return result;
}
