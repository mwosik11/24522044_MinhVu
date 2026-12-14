import type { FeedItem, Post } from '../../types/post';

export interface FeedState {
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  items: FeedItem[];
}

export type FeedAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; posts: Post[] }
  | { type: 'LOAD_FAILURE'; error: string }
  | { type: 'OPTIMISTIC_ADD'; post: Post; previewUrl: string }
  | { type: 'OPTIMISTIC_RETRY'; clientRequestId: string }
  | { type: 'OPTIMISTIC_CONFIRM'; clientRequestId: string; post: Post }
  | { type: 'OPTIMISTIC_FAIL'; clientRequestId: string; error: string }
  | { type: 'OPTIMISTIC_DISMISS'; clientRequestId: string }
  | { type: 'REMOTE_INSERTED'; post: Post };

export const initialFeedState: FeedState = { status: 'loading', error: null, items: [] };

const confirmed = (post: Post): FeedItem => ({ post, sync: 'confirmed' });

const isLocal = (item: FeedItem) => item.sync !== 'confirmed';

function matchesRequest(item: FeedItem, clientRequestId: string) {
  return isLocal(item) && item.post.clientRequestId === clientRequestId;
}

/**
 * Settle a server post into the feed exactly once:
 *  - same _id already shown            → keep the list as is (dedupe)
 *  - our own optimistic card is waiting → swap it in place (no jump, no duplicate)
 *  - otherwise                          → prepend
 */
function settle(items: FeedItem[], post: Post): FeedItem[] {
  const withoutLocal = (list: FeedItem[]) =>
    post.clientRequestId ? list.filter((i) => !matchesRequest(i, post.clientRequestId as string)) : list;

  if (items.some((i) => i.sync === 'confirmed' && i.post._id === post._id)) return withoutLocal(items);

  const localIndex = post.clientRequestId
    ? items.findIndex((i) => matchesRequest(i, post.clientRequestId as string))
    : -1;
  if (localIndex === -1) return [confirmed(post), ...items];

  return items.map((item, index) => (index === localIndex ? confirmed(post) : item));
}

export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, status: 'loading', error: null };

    case 'LOAD_SUCCESS': {
      const seen = new Set<string>();
      const server = action.posts.filter((p) => {
        if (seen.has(p._id)) return false;
        seen.add(p._id);
        return true;
      });
      // Unsent local cards stay on top, unless the server already has them
      const settledRequests = new Set(server.map((p) => p.clientRequestId));
      const local = state.items.filter((i) => isLocal(i) && !settledRequests.has(i.post.clientRequestId));
      return { status: 'ready', error: null, items: [...local, ...server.map(confirmed)] };
    }

    case 'LOAD_FAILURE':
      return { ...state, status: 'error', error: action.error };

    case 'OPTIMISTIC_ADD':
      return {
        ...state,
        items: [{ post: action.post, sync: 'pending', previewUrl: action.previewUrl }, ...state.items],
      };

    case 'OPTIMISTIC_RETRY':
      return {
        ...state,
        items: state.items.map((item) => {
          if (!matchesRequest(item, action.clientRequestId)) return item;
          const { errorMessage, ...rest } = item;
          return { ...rest, sync: 'pending' };
        }),
      };

    case 'OPTIMISTIC_CONFIRM':
    case 'REMOTE_INSERTED':
      return { ...state, items: settle(state.items, action.post) };

    case 'OPTIMISTIC_FAIL':
      return {
        ...state,
        items: state.items.map((item) =>
          matchesRequest(item, action.clientRequestId) ? { ...item, sync: 'failed', errorMessage: action.error } : item,
        ),
      };

    case 'OPTIMISTIC_DISMISS':
      return { ...state, items: state.items.filter((item) => !matchesRequest(item, action.clientRequestId)) };
  }
}