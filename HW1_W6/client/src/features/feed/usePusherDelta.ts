import { useEffect, useEffectEvent, useState } from 'react';
import Pusher from 'pusher-js';
import { PostSchema, type Post } from '../../types/post';

export const POSTS_CHANNEL = 'posts';
export const POST_INSERTED_EVENT = 'inserted';

export type LiveStatus = 'disabled' | 'connecting' | 'connected' | 'unavailable';

interface PusherConfig {
  key: string;
  cluster: string;
}

/**
 * Subscribes once to the `posts` channel and hands every *validated* inserted post
 * to onInsert. No full-feed refetch: the caller merges the delta into state.
 * Exactly one socket per mount, torn down completely on unmount.
 */
export function usePusherDelta(config: PusherConfig | null, onInsert: (post: Post) => void): LiveStatus {
  const [status, setStatus] = useState<LiveStatus>(config ? 'connecting' : 'disabled');

  // Latest callback without re-subscribing when the parent re-renders
  const handleInsert = useEffectEvent((raw: unknown) => {
    const parsed = PostSchema.safeParse(raw);
    if (parsed.success) onInsert(parsed.data);
    else console.warn('[pusher] dropped malformed post payload', parsed.error.issues);
  });

  const key = config?.key;
  const cluster = config?.cluster;

  useEffect(() => {
    if (!key || !cluster) return undefined;

    const pusher = new Pusher(key, { cluster, forceTLS: true });
    const channel = pusher.subscribe(POSTS_CHANNEL);
    channel.bind(POST_INSERTED_EVENT, (raw: unknown) => handleInsert(raw));
    pusher.connection.bind('state_change', ({ current }: { current: string }) => {
      setStatus(current === 'connected' ? 'connected' : current === 'connecting' ? 'connecting' : 'unavailable');
    });

    return () => {
      channel.unbind_all();
      pusher.connection.unbind_all();
      pusher.unsubscribe(POSTS_CHANNEL);
      pusher.disconnect();
    };
  }, [key, cluster]);

  return status;
}