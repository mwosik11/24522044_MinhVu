import { ALL } from '../constants.js'

export const initialState = {
  theme: 'dark',
  filters: { player: ALL, stage: ALL },
  feed: { status: 'IDLE', items: [], error: null, reloadToken: 0 },
}

function patchReel(items, reelId, patch) {
  return items.map((reel) => (reel._id === reelId ? { ...reel, ...patch } : reel))
}

// PURE reducer: no fetch, no localStorage, no Date.now(), no mutation.
export function appReducer(state, action) {
  switch (action.type) {
    case 'THEME_TOGGLED':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' }

    case 'FILTER_CHANGED':
      return { ...state, filters: { ...state.filters, [action.key]: action.value } }

    case 'FILTERS_RESET':
      return { ...state, filters: initialState.filters }

    case 'FEED_REQUESTED':
      return { ...state, feed: { ...state.feed, status: 'LOADING', error: null } }

    case 'FEED_SUCCEEDED':
      return { ...state, feed: { ...state.feed, status: 'SUCCESS', items: action.items, error: null } }

    case 'FEED_FAILED':
      return { ...state, feed: { ...state.feed, status: 'ERROR', error: action.error } }

    case 'FEED_RELOAD_REQUESTED':
      return { ...state, feed: { ...state.feed, reloadToken: state.feed.reloadToken + 1 } }

    case 'ENDORSE_SUCCEEDED':
      return {
        ...state,
        feed: {
          ...state.feed,
          items: patchReel(state.feed.items, action.reelId, {
            endorsements: action.endorsements,
            endorsedByMe: true,
          }),
        },
      }

    case 'ENDORSE_CONFLICT':
      // 409: the server confirms this voter already signed → sync the real count from the server
      return {
        ...state,
        feed: {
          ...state.feed,
          items: patchReel(state.feed.items, action.reelId, {
            endorsedByMe: true,
            ...(Number.isFinite(action.endorsements) ? { endorsements: action.endorsements } : {}),
          }),
        },
      }

    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}