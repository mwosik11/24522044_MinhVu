import Pusher from 'pusher';
import type { PostRecord } from '../../../shared/postContract';
import type { PostBroadcaster } from '../services/postService';

export function createPusherBroadcaster(): PostBroadcaster {
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;
  const configured = Boolean(PUSHER_APP_ID && PUSHER_KEY && PUSHER_SECRET && PUSHER_CLUSTER);

  if (!configured) {
    console.warn('[realtime] Pusher is not configured; REST + offline queue remain available.');
    return async () => undefined;
  }

  const pusher = new Pusher({
    appId: PUSHER_APP_ID!,
    key: PUSHER_KEY!,
    secret: PUSHER_SECRET!,
    cluster: PUSHER_CLUSTER!,
    useTLS: true,
  });

  return async (post: PostRecord) => {
    await pusher.trigger('posts', 'post:created', post);
  };
}
