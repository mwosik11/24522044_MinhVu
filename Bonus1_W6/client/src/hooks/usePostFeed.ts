import { useCallback, useEffect, useRef, useState } from 'react';
import type { CreatePostInput, PostRecord } from '../../../shared/postContract';
import { ApiError, createPost, fetchPosts, NetworkError } from '../lib/api';
import { AuthRequiredError } from '../lib/auth';
import { mergeFeedPost, removeFeedPost } from '../lib/feedMerge';
import { offlinePostQueue, type OfflinePostQueue } from '../lib/offlineQueue';
import { drainOutbox } from '../lib/outboxSync';
import type { FeedPost } from '../types/post';
import { toPendingFeedPost } from '../types/post';
import { usePusherPosts } from './usePusherPosts';

export function isRetryable(error: unknown): boolean {
  return error instanceof NetworkError || error instanceof AuthRequiredError || (error instanceof ApiError && error.retryable);
}

export interface PostFeedDependencies {
  /** uid of the signed-in user; null while signed out (the outbox then waits). */
  currentUid?: string | null;
  queue?: OfflinePostQueue;
  send?: typeof createPost;
  load?: typeof fetchPosts;
}

export function usePostFeed({ currentUid = 'demo-user', queue = offlinePostQueue, send = createPost, load = fetchPosts }: PostFeedDependencies = {}) {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [queueCount, setQueueCount] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);
  const flushingRef = useRef(false);

  const upsert = useCallback((incoming: FeedPost) => {
    setPosts((current) => mergeFeedPost(current, incoming));
  }, []);

  const refreshQueueCount = useCallback(async () => {
    const entries = await queue.list();
    setQueueCount(entries.length);
    return entries;
  }, [queue]);

  const acceptServerPost = useCallback((post: PostRecord) => {
    upsert({ ...post, syncState: 'synced' });
    // Covers the "timeout but committed" case: a Pusher event or a replay can confirm a post
    // that is still sitting in the outbox, so it must leave the queue as well.
    void queue.remove(post.clientRequestId).then(refreshQueueCount).catch((error: unknown) => {
      console.error('[offline-queue] Could not remove synchronized item:', error);
    });
  }, [upsert, queue, refreshQueueCount]);

  const realtimeEnabled = usePusherPosts(acceptServerPost);

  const flushQueue = useCallback(async () => {
    if (flushingRef.current || !navigator.onLine || !currentUid) return;
    flushingRef.current = true;

    try {
      // Only replay what THIS user wrote on this device: after a sign-out/sign-in switch the
      // other account's queued posts must never be published under the new identity.
      const entries = (await refreshQueueCount()).filter((e) => !e.authorUid || e.authorUid === currentUid);
      if (entries.length === 0) return;
      const result = await drainOutbox({
        entries,
        send,
        isRetryable,
        onSynced: async (entry, post) => {
          await queue.remove(entry.clientRequestId);
          acceptServerPost(post);
        },
        onFailure: async (entry, message, retryable) => {
          await queue.recordFailure(entry.clientRequestId, message, !retryable);
          upsert(toPendingFeedPost({ ...entry, attempts: entry.attempts + 1, lastError: message, needsAttention: !retryable }));
        },
      });

      if (result.pausedByTransientError) {
        setNotice('Synchronization paused. Pending posts remain safely stored on this device.');
      } else if (result.needsAttention > 0) {
        setNotice(`${result.needsAttention} queued post(s) were rejected by the server and need your attention.`);
      } else if (result.synced > 0) {
        setNotice(`${result.synced} pending post(s) synchronized.`);
      }
    } catch (error) {
      setNotice(error instanceof Error ? `Offline storage unavailable: ${error.message}` : 'Offline storage unavailable.');
    } finally {
      flushingRef.current = false;
      await refreshQueueCount().catch(() => undefined);
    }
  }, [acceptServerPost, currentUid, queue, refreshQueueCount, send, upsert]);

  useEffect(() => {
    let cancelled = false;

    const hydrate = async () => {
      try {
        const serverPosts = await load();
        if (!cancelled) {
          setPosts((current) => serverPosts.reduce(
            (accumulator, post) => mergeFeedPost(accumulator, { ...post, syncState: 'synced' }),
            current,
          ));
          setFeedError(null);
        }
      } catch (error) {
        if (!cancelled) setFeedError(error instanceof Error ? error.message : 'Could not load posts.');
      }

      try {
        const queued = await refreshQueueCount();
        if (!cancelled) {
          setPosts((current) => queued.reduce(
            (accumulator, item) => mergeFeedPost(accumulator, toPendingFeedPost(item)),
            current,
          ));
        }
      } catch (error) {
        if (!cancelled) setNotice(error instanceof Error ? `Offline storage unavailable: ${error.message}` : 'Offline storage unavailable.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }

      if (!cancelled && navigator.onLine) void flushQueue();
    };

    void hydrate();
    const handleOnline = () => {
      setNotice('Connection restored. Synchronizing saved posts…');
      void flushQueue();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [flushQueue, load, refreshQueueCount]);

  /**
   * Resolves when the post is either confirmed by the server or safely stored in the outbox.
   * Rejects only for permanent failures (validation, auth, idempotency conflict) so the caller
   * can roll the optimistic card back and show an explicit error.
   */
  const publish = useCallback(async (input: CreatePostInput, createdAt: string) => {
    try {
      const result = await send(input);
      acceptServerPost(result.post);
      setNotice(result.replayed ? 'The server recognized this request and returned its saved result.' : 'Post published and synchronized.');
    } catch (error) {
      if (!isRetryable(error)) throw error;

      const queued = await queue.enqueue(input, createdAt, currentUid ?? undefined);
      upsert(toPendingFeedPost(queued));
      await refreshQueueCount();
      setNotice(error instanceof AuthRequiredError || (error instanceof ApiError && error.status === 401)
        ? 'Your session expired. The post is saved locally and will sync after you sign in again.'
        : 'Network unavailable. Your post is saved locally and will sync when the connection returns.');
      // A timeout is ambiguous (the server may have committed). If the browser still reports
      // online, reconcile right away: the same clientRequestId makes this retry safe.
      if (navigator.onLine) void flushQueue();
    }
  }, [acceptServerPost, currentUid, queue, refreshQueueCount, send, upsert, flushQueue]);

  /** Retry everything, or one specific entry that previously needed attention. */
  const retrySync = useCallback(async (clientRequestId?: string) => {
    if (clientRequestId) await queue.markForRetry(clientRequestId);
    setNotice('Retrying pending synchronization…');
    await flushQueue();
  }, [flushQueue, queue]);

  /** Explicit rollback for a queued post the user no longer wants to send. */
  const discard = useCallback(async (clientRequestId: string) => {
    await queue.remove(clientRequestId);
    setPosts((current) => removeFeedPost(current, clientRequestId));
    await refreshQueueCount();
    setNotice('The unsent post was removed from this device.');
  }, [queue, refreshQueueCount]);

  return {
    posts,
    publish,
    retrySync,
    discard,
    isLoading,
    queueCount,
    notice,
    feedError,
    realtimeEnabled,
  };
}
