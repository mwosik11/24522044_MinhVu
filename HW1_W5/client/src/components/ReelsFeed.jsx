import { useMemo } from 'react'
import { useAppDispatch, useAppState } from '../context/useApp.js'
import { selectVisibleReels } from '../context/selectors.js'
import { useReelsFeed } from '../hooks/useReelsFeed.js'
import { ReelCard } from './ReelCard.jsx'

export function ReelsFeed() {
  const { feed, filters } = useAppState()
  const dispatch = useAppDispatch()
  useReelsFeed(feed.reloadToken)

  // Zero-effect derived filtering: filter during render, memoized on [items, filters]
  const visibleReels = useMemo(() => selectVisibleReels(feed.items, filters), [feed.items, filters])

  if (feed.status === 'IDLE' || feed.status === 'LOADING') {
    return (
      <section id="feed" className="reels-feed" aria-busy="true" aria-label="Evidence reels">
        <p className="reel reel--skeleton">Loading handcam POV…</p>
      </section>
    )
  }

  if (feed.status === 'ERROR') {
    return (
      <section id="feed" className="reels-feed reels-feed--center" aria-label="Evidence reels">
        <div role="alert" className="feed-alert">
          <p>Could not load clips: {feed.error}</p>
          <button type="button" className="btn btn--primary" onClick={() => dispatch({ type: 'FEED_RELOAD_REQUESTED' })}>
            Retry
          </button>
        </div>
      </section>
    )
  }

  if (visibleReels.length === 0) {
    return (
      <section id="feed" className="reels-feed reels-feed--center" aria-label="Evidence reels">
        <p>No clips match the current filters.</p>
      </section>
    )
  }

  return (
    <section id="feed" className="reels-feed" aria-label="Evidence reels" tabIndex={-1}>
      {visibleReels.map((reel, index) => (
        <ReelCard key={reel._id} reel={reel} isFirst={index === 0} />
      ))}
    </section>
  )
}