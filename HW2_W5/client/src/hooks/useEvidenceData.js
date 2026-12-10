import { useEffect } from 'react'
import { fetchDrafts, fetchReels } from '../api/evidenceApi.js'
import { useAppDispatch } from '../context/useApp.js'

// Loads the reels list and the staged drafts once. AbortController cancels both on unmount / StrictMode.
export function useEvidenceData() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const ignoreAbort = (onError) => (err) => {
      if (err.name !== 'AbortError') onError(err)
    }

    dispatch({ type: 'REELS_REQUESTED' })
    fetchReels({ signal })
      .then((items) => dispatch({ type: 'REELS_SUCCEEDED', items }))
      .catch(ignoreAbort((err) => dispatch({ type: 'REELS_FAILED', error: err.message })))

    fetchDrafts({ signal })
      .then((items) => dispatch({ type: 'DRAFTS_SUCCEEDED', items }))
      .catch(ignoreAbort((err) => dispatch({ type: 'DRAFTS_FAILED', error: err.message })))

    return () => controller.abort()
  }, [dispatch])
}