import { PostSchema, type Post, type RealtimeEvent } from '@s3t/contracts';

export type RealtimeStatus = 'offline' | 'connecting' | 'live';
export interface ActivityItem { id: string; collection: RealtimeEvent['collection']; operation: RealtimeEvent['operation']; label: string; at: string }

export interface PulseState {
  feed: Post[];
  /** Live signature counts by petition id, from the petitions Change Stream. */
  signatures: Record<string, number>;
  /** Bumped whenever the tracker stream reports a new snapshot (pages refetch the full table). */
  trackerVersion: number;
  activity: ActivityItem[];
  realtime: RealtimeStatus;
}

export type PulseAction =
  | { type: 'feed/loaded'; posts: Post[] }
  | { type: 'feed/upserted'; post: Post }
  | { type: 'feed/removed'; clientRequestId: string }
  | { type: 'petition/count'; petitionId: string; signatures: number }
  | { type: 'realtime/event'; event: RealtimeEvent }
  | { type: 'realtime/status'; status: RealtimeStatus };

export const initialPulseState: PulseState = { feed: [], signatures: {}, trackerVersion: 0, activity: [], realtime: 'offline' };

const MAX_FEED = 50;
const MAX_ACTIVITY = 20;

/** Same post can arrive three ways (optimistic, POST response, Change Stream): dedupe by clientRequestId. */
function upsert(feed: Post[], post: Post): Post[] {
  const rest = feed.filter((item) => item.clientRequestId !== post.clientRequestId && item.id !== post.id);
  return [post, ...rest].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, MAX_FEED);
}

function describe(event: RealtimeEvent): string {
  const doc = event.document ?? {};
  switch (event.collection) {
    case 'posts':
      return `New fan reaction from ${String(doc['authorName'] ?? 'a fan')}`;
    case 'reels':
      return `New reel: ${String(doc['title'] ?? event.id)}`;
    case 'streaks':
      return `Tracker updated: losing streak ${String(doc['losingStreak'] ?? '?')}`;
    case 'petitions':
      return `Petition now at ${String(doc['signatures'] ?? '?')} signatures`;
  }
}

/** Pure reducer (no I/O): every transition is unit-tested. */
export function pulseReducer(state: PulseState, action: PulseAction): PulseState {
  switch (action.type) {
    case 'feed/loaded':
      return { ...state, feed: action.posts.reduce(upsert, state.feed) };
    case 'feed/upserted':
      return { ...state, feed: upsert(state.feed, action.post) };
    case 'feed/removed':
      return { ...state, feed: state.feed.filter((post) => post.clientRequestId !== action.clientRequestId) };
    case 'petition/count':
      // Counts only grow: a late, smaller value (older event or slow response) is ignored.
      return (state.signatures[action.petitionId] ?? -1) >= action.signatures ? state : { ...state, signatures: { ...state.signatures, [action.petitionId]: action.signatures } };
    case 'realtime/status':
      return state.realtime === action.status ? state : { ...state, realtime: action.status };
    case 'realtime/event': {
      const { event } = action;
      let next: PulseState = {
        ...state,
        activity: [{ id: `${event.collection}:${event.id}:${event.emittedAt}`, collection: event.collection, operation: event.operation, label: describe(event), at: event.emittedAt }, ...state.activity].slice(0, MAX_ACTIVITY)
      };
      if (event.collection === 'posts') {
        const post = PostSchema.safeParse(event.document);
        if (post.success) next = { ...next, feed: upsert(next.feed, post.data) };
      }
      if (event.collection === 'streaks') next = { ...next, trackerVersion: state.trackerVersion + 1 };
      if (event.collection === 'petitions' && typeof event.document?.['signatures'] === 'number') {
        next = pulseReducer(next, { type: 'petition/count', petitionId: event.id, signatures: event.document['signatures'] });
      }
      return next;
    }
  }
}
