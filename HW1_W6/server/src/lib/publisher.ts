import Pusher from 'pusher';
import type { PostDTO } from '../schemas/post.js';

export const POSTS_CHANNEL = 'posts';
export const POST_INSERTED_EVENT = 'inserted';

/** Broadcasts feed deltas. Failures must never fail the HTTP request that caused them. */
export interface FeedPublisher {
  postInserted(post: PostDTO): Promise<void>;
}

export interface PusherOptions {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function createPusherPublisher(opts: PusherOptions): FeedPublisher {
  const pusher = new Pusher({ ...opts, useTLS: true });
  return {
    async postInserted(post) {
      try {
        await pusher.trigger(POSTS_CHANNEL, POST_INSERTED_EVENT, post);
      } catch (err) {
        console.error('[pusher] trigger failed', err);
      }
    },
  };
}

/** Used when Pusher is not configured: the feed still works, just without live deltas. */
export const noopPublisher: FeedPublisher = {
  async postInserted() {
    /* intentionally empty */
  },
};