import type { Post } from '../../schemas/post'

export type FeedState =
  | { status: 'loading'; posts: readonly Post[] }
  | { status: 'ready'; posts: readonly Post[] }
  | { status: 'error'; posts: readonly Post[]; error: string }

export type FeedAction =
  | { type: 'FETCH_START' }
  | { type: 'FETCH_SUCCESS'; posts: readonly Post[] }
  | { type: 'FETCH_ERROR'; error: string }
  | { type: 'POST_UPSERTED'; post: Post }

export const initialFeedState: FeedState = { status: 'loading', posts: [] }

/** Prepends a new post, or replaces it in place when the _id already exists (dedup). */
export function upsertById(posts: readonly Post[], incoming: Post): readonly Post[] {
  const index = posts.findIndex((p) => p._id === incoming._id)
  if (index === -1) return [incoming, ...posts]
  if (posts[index] === incoming) return posts // same reference → no re-render
  return posts.with(index, incoming) // ES2023, immutable
}

export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'FETCH_START':
      return { status: 'loading', posts: state.posts }

    case 'FETCH_SUCCESS': {
      // Race condition: a Pusher event may arrive BEFORE GET /posts resolves.
      // Keep realtime posts that are not part of the fetched result.
      const fetchedIds = new Set(action.posts.map((p) => p._id))
      const liveOnly = state.posts.filter((p) => !fetchedIds.has(p._id))
      return { status: 'ready', posts: [...liveOnly, ...action.posts] }
    }

    case 'FETCH_ERROR':
      return { status: 'error', posts: state.posts, error: action.error }

    case 'POST_UPSERTED': {
      const posts = upsertById(state.posts, action.post)
      return posts === state.posts ? state : { ...state, posts }
    }
  }
}