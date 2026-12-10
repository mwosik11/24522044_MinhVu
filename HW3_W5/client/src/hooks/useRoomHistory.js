import { useCallback, useEffect } from 'react'
import { fetchHistory } from '../api/chatApi.js'
import { useAppDispatch } from '../context/useApp.js'

function loadPage(dispatch, roomId, { before, signal, older = false } = {}) {
  dispatch({ type: 'HISTORY_REQUESTED', roomId })
  return fetchHistory(roomId, { before, signal })
    .then(({ items, hasMore }) => dispatch({ type: 'HISTORY_SUCCEEDED', roomId, items, hasMore, older }))
    .catch((err) => {
      if (err.name === 'AbortError') return
      dispatch({ type: 'HISTORY_FAILED', roomId, error: err.message })
    })
}

// Loads the newest page every time a room becomes active (catches up on messages sent while we were
// subscribed to the other room). The reducer merges by _id, so overlaps with live events are harmless.
export function useRoomHistory(roomId) {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const controller = new AbortController()
    loadPage(dispatch, roomId, { signal: controller.signal })
    return () => controller.abort()
  }, [roomId, dispatch])
}

// "Load older messages" button (cursor = createdAt of the oldest message on screen)
export function useLoadOlder(roomId) {
  const dispatch = useAppDispatch()
  return useCallback((oldestCreatedAt) => loadPage(dispatch, roomId, { before: oldestCreatedAt, older: true }), [dispatch, roomId])
}