import { useCallback, useEffect, useReducer } from 'react'
import { type Match, MatchListSchema } from '../../domain/match.ts'
import { fetchJson } from '../../lib/fetchJson.ts'
import { initialMatchesState, matchesReducer } from './matchesReducer.ts'

export const MATCHES_URL = `${import.meta.env.BASE_URL}matches.json`

export function useMatches(url: string = MATCHES_URL) {
  const [state, dispatch] = useReducer(matchesReducer, initialMatchesState)

  useEffect(() => {
    // Abort on unmount or URL change so a slow response never overwrites newer state
    const controller = new AbortController()
    fetchJson(url, MatchListSchema, { signal: controller.signal })
      .then((matches) => {
        dispatch({ type: 'loaded', matches })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message = error instanceof Error ? error.message : 'Unknown error'
        dispatch({ type: 'failed', message })
      })
    return () => {
      controller.abort()
    }
  }, [url])

  // The reducer reads the latest state, so this callback never goes stale
  const addMatch = useCallback((match: Match) => {
    dispatch({ type: 'added', match })
  }, [])

  return { state, addMatch }
}