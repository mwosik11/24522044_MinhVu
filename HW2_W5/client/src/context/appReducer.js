export const AGENT_LOG_LIMIT = 30

export const initialState = {
  reels: { status: 'IDLE', items: [], error: null },
  selectedReelId: null,
  drafts: { status: 'IDLE', items: [], error: null },
  // Telemetry + ban comparison of the LAST LOADED reel (may lag behind selectedReelId while loading)
  insights: { reelId: null, telemetry: null, comparison: null, error: null },
  // mode: CHECKING | NATIVE | SHIM | UNSUPPORTED
  agent: { mode: 'CHECKING', tools: [], log: [] },
}

// PURE reducer: ids and timestamps are created by the caller, never in here.
export function appReducer(state, action) {
  switch (action.type) {
    case 'REELS_REQUESTED':
      return { ...state, reels: { ...state.reels, status: 'LOADING', error: null } }

    case 'REELS_SUCCEEDED':
      return {
        ...state,
        reels: { status: 'SUCCESS', items: action.items, error: null },
        selectedReelId: state.selectedReelId ?? action.items[0]?._id ?? null,
      }

    case 'REELS_FAILED':
      return { ...state, reels: { ...state.reels, status: 'ERROR', error: action.error } }

    case 'REEL_SELECTED':
      return { ...state, selectedReelId: action.reelId }

    case 'INSIGHTS_SUCCEEDED':
      return {
        ...state,
        insights: { reelId: action.reelId, telemetry: action.telemetry, comparison: action.comparison, error: null },
      }

    case 'INSIGHTS_FAILED':
      return { ...state, insights: { reelId: action.reelId, telemetry: null, comparison: null, error: action.error } }

    case 'DRAFTS_SUCCEEDED':
      return { ...state, drafts: { status: 'SUCCESS', items: action.items, error: null } }

    case 'DRAFTS_FAILED':
      return { ...state, drafts: { ...state.drafts, status: 'ERROR', error: action.error } }

    case 'DRAFT_STAGED':
      return { ...state, drafts: { ...state.drafts, items: [action.draft, ...state.drafts.items] } }

    case 'AGENT_STATUS_CHANGED':
      return { ...state, agent: { ...state.agent, mode: action.mode, tools: action.tools } }

    case 'AGENT_ACTIVITY_LOGGED':
      return {
        ...state,
        agent: { ...state.agent, log: [action.entry, ...state.agent.log].slice(0, AGENT_LOG_LIMIT) },
      }

    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}