import { useEffect } from 'react'
import { fetchBanComparison, fetchTelemetry } from '../api/evidenceApi.js'
import { useAppDispatch, useAppState } from '../context/useApp.js'

// Loads telemetry + ban comparison whenever the selected reel changes (by a human click OR an agent tool call).
export function useSelectedReelInsights() {
  const { selectedReelId } = useAppState()
  const dispatch = useAppDispatch()

  useEffect(() => {
    if (!selectedReelId) return undefined
    const controller = new AbortController()
    const { signal } = controller

    Promise.all([fetchTelemetry(selectedReelId, { signal }), fetchBanComparison(selectedReelId, { signal })])
      .then(([telemetry, comparison]) =>
        dispatch({ type: 'INSIGHTS_SUCCEEDED', reelId: selectedReelId, telemetry, comparison }),
      )
      .catch((err) => {
        if (err.name === 'AbortError') return // switching reels quickly cancels the stale request
        dispatch({ type: 'INSIGHTS_FAILED', reelId: selectedReelId, error: err.message })
      })

    return () => controller.abort()
  }, [selectedReelId, dispatch])
}