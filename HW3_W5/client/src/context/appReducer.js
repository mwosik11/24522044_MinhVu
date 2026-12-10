import { DEFAULT_ROOM_ID, ROOM_IDS } from '../constants.js'

const emptyRoom = () => ({ status: 'IDLE', items: [], hasMore: false, error: null })
const emptyRooms = () => Object.fromEntries(ROOM_IDS.map((id) => [id, emptyRoom()]))

export const initialState = {
  auth: { status: 'LOADING', user: null, error: null }, // LOADING | SIGNED_OUT | SIGNED_IN
  activeRoomId: DEFAULT_ROOM_ID,
  drawerOpen: false,
  connection: 'initialized', // pusher-js connection state
  rooms: emptyRooms(),
  agent: { mode: 'CHECKING', tools: [] },
}

// Merge by _id (the sender also receives its own message through Pusher) and keep chronological order.
// Returns the SAME array when nothing is new → no re-render for duplicate events.
function mergeMessages(existing, incoming) {
  const byId = new Map(existing.map((m) => [m._id, m]))
  let changed = false
  for (const message of incoming) {
    if (!byId.has(message._id)) {
      byId.set(message._id, message)
      changed = true
    }
  }
  if (!changed) return existing
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id))
}

function updateRoom(state, roomId, update) {
  const room = state.rooms[roomId]
  if (!room) return state
  const next = update(room)
  return next === room ? state : { ...state, rooms: { ...state.rooms, [roomId]: next } }
}

// PURE reducer: no fetch, no Pusher, no Date.now(), no mutation.
export function appReducer(state, action) {
  switch (action.type) {
    case 'AUTH_CHANGED':
      return action.user
        ? { ...state, auth: { status: 'SIGNED_IN', user: action.user, error: null } }
        : { ...state, auth: { status: 'SIGNED_OUT', user: null, error: null }, rooms: emptyRooms(), connection: 'initialized' }

    case 'AUTH_FAILED':
      return { ...state, auth: { ...state.auth, error: action.error } }

    case 'ROOM_SELECTED':
      return { ...state, activeRoomId: action.roomId, drawerOpen: false }

    case 'DRAWER_TOGGLED':
      return { ...state, drawerOpen: !state.drawerOpen }

    case 'CONNECTION_CHANGED':
      return state.connection === action.state ? state : { ...state, connection: action.state }

    case 'HISTORY_REQUESTED':
      return updateRoom(state, action.roomId, (room) => ({ ...room, status: 'LOADING', error: null }))

    case 'HISTORY_SUCCEEDED':
      return updateRoom(state, action.roomId, (room) => ({
        status: 'SUCCESS',
        items: mergeMessages(room.items, action.items),
        // "older messages exist?" is only known from the first page or an explicit "load older" page;
        // re-fetching the newest page when re-entering a room keeps the previous answer.
        hasMore: action.older || room.items.length === 0 ? action.hasMore : room.hasMore,
        error: null,
      }))

    case 'HISTORY_FAILED':
      return updateRoom(state, action.roomId, (room) => ({ ...room, status: 'ERROR', error: action.error }))

    case 'MESSAGE_RECEIVED':
      return updateRoom(state, action.message.roomId, (room) => {
        const items = mergeMessages(room.items, [action.message])
        return items === room.items ? room : { ...room, items }
      })

    case 'AGENT_STATUS_CHANGED':
      return { ...state, agent: { mode: action.mode, tools: action.tools } }

    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}