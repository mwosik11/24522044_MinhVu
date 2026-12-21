import { useEffect, useLayoutEffect, useRef } from 'react';
import Pusher from 'pusher-js';
import { PostSchema, type PostRecord } from '../../../shared/postContract';

const PUSHER_KEY = import.meta.env.VITE_PUSHER_KEY;
const PUSHER_CLUSTER = import.meta.env.VITE_PUSHER_CLUSTER;

/** Maintains one subscription and always invokes the latest event callback. */
export function usePusherPosts(onPost: (post: PostRecord) => void): boolean {
  const onPostRef = useRef(onPost);
  // Keep the latest callback without re-subscribing (writing a ref during render is unsafe in React 19).
  useLayoutEffect(() => {
    onPostRef.current = onPost;
  }, [onPost]);

  useEffect(() => {
    if (!PUSHER_KEY || !PUSHER_CLUSTER) return undefined;

    const pusher = new Pusher(PUSHER_KEY, { cluster: PUSHER_CLUSTER, forceTLS: true });
    const channel = pusher.subscribe('posts');
    const handlePost = (rawPayload: unknown) => {
      const parsed = PostSchema.safeParse(rawPayload);
      if (parsed.success) onPostRef.current(parsed.data);
    };

    channel.bind('post:created', handlePost);
    return () => {
      channel.unbind('post:created', handlePost);
      pusher.unsubscribe('posts');
      pusher.disconnect();
    };
  }, []);

  return Boolean(PUSHER_KEY && PUSHER_CLUSTER);
}
