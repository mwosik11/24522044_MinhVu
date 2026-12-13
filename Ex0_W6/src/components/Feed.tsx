import type { FeedState } from '../features/feed/feedReducer'
import { PostCard } from './PostCard'

type FeedProps = {
  state: FeedState
  onRetry: () => void
}

const SKELETON_IDS = ['sk-1', 'sk-2', 'sk-3'] as const

export function Feed({ state, onRetry }: FeedProps) {
  if (state.status === 'loading' && state.posts.length === 0) {
    return (
      <section aria-busy="true" aria-label="Loading feed">
        {SKELETON_IDS.map((id) => (
          <div key={id} className="skeleton-card" />
        ))}
      </section>
    )
  }

  return (
    <section aria-labelledby="feed-title">
      <h2 id="feed-title">Evidence feed</h2>

      {state.status === 'error' && (
        <div role="alert" className="feed-error">
          <p>Could not load the feed: {state.error}</p>
          <button type="button" onClick={onRetry}>Retry</button>
        </div>
      )}

      {state.status === 'ready' && state.posts.length === 0 && <p>No posts yet.</p>}

      <ul className="post-list">
        {state.posts.map((post) => (
          <li key={post._id}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
    </section>
  )
}