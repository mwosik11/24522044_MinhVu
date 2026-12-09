import { useEffect } from 'react'
import { fetchReels } from '../api/reelsApi.js'
import { useAppDispatch } from '../context/useApp.js'

// Loads the feed once (and again on every Retry). AbortController cancels the previous request on
// unmount / StrictMode double-invoke / rapid retries, so a stale response can never overwrite newer state.
export function useReelsFeed(reloadToken) {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const controller = new AbortController()
    dispatch({ type: 'FEED_REQUESTED' })

    fetchReels({ signal: controller.signal })
      .then((items) => dispatch({ type: 'FEED_SUCCEEDED', items }))
      .catch((err) => {
        if (err.name === 'AbortError') return // intentional cancel → not an error
        dispatch({ type: 'FEED_FAILED', error: err.message })
      })

    return () => controller.abort()
  }, [dispatch, reloadToken])
}