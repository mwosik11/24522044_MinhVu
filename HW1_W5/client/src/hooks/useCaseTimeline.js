import { useEffect, useState } from 'react'
import { fetchCaseTimeline } from '../api/reelsApi.js'

export function useCaseTimeline() {
  const [view, setView] = useState({ status: 'LOADING', events: [], error: null })

  useEffect(() => {
    const controller = new AbortController()
    fetchCaseTimeline({ signal: controller.signal })
      .then((events) => setView({ status: 'SUCCESS', events, error: null }))
      .catch((err) => {
        if (err.name === 'AbortError') return
        setView({ status: 'ERROR', events: [], error: err.message })
      })
    return () => controller.abort()
  }, [])

  return view
}