import type { Match } from '../../domain/match.ts'

export type MatchesState =
  | { status: 'loading' }
  | { status: 'ready'; matches: Match[] }
  | { status: 'error'; message: string }

export type MatchesAction =
  | { type: 'loaded'; matches: Match[] }
  | { type: 'failed'; message: string }
  | { type: 'added'; match: Match }

export const initialMatchesState: MatchesState = { status: 'loading' }

export function matchesReducer(state: MatchesState, action: MatchesAction): MatchesState {
  switch (action.type) {
    case 'loaded':
      return { status: 'ready', matches: action.matches }
    case 'failed':
      return { status: 'error', message: action.message }
    case 'added':
      // Ignore adds before the season has loaded; dedupe by id
      if (state.status !== 'ready') return state
      if (state.matches.some((match) => match.id === action.match.id)) return state
      return { status: 'ready', matches: [...state.matches, action.match] }
  }
}