import { ROOMS } from '../constants.js'
import { useAppDispatch, useAppState } from '../context/useApp.js'

const AGENT_LABEL = {
  CHECKING: 'Checking…',
  NATIVE: 'WebMCP active',
  SHIM: 'WebMCP dev shim',
  UNSUPPORTED: 'Not available in this browser',
}

// Toggle + drawer are adjacent siblings: the CSS rule `.drawer-toggle[aria-expanded="true"] + .chat-drawer`
// shows the drawer below 600px, so the ARIA state is the single source of truth for the visual state.
export function RoomDrawer() {
  const { activeRoomId, drawerOpen, rooms, agent } = useAppState()
  const dispatch = useAppDispatch()
  const activeRoom = ROOMS.find((r) => r.id === activeRoomId)

  return (
    <>
      <button
        type="button"
        className="drawer-toggle btn btn--ghost"
        aria-expanded={drawerOpen}
        aria-controls="room-drawer"
        onClick={() => dispatch({ type: 'DRAWER_TOGGLED' })}
      >
        <span aria-hidden="true">☰</span> Rooms · {activeRoom.name}
      </button>

      <nav id="room-drawer" className="chat-drawer" aria-label="Chat rooms">
        <h2 className="chat-drawer__title">Rooms</h2>
        <ul className="room-list">
          {ROOMS.map((room) => (
            <li key={room.id}>
              <button
                type="button"
                className="room-list__item"
                aria-current={room.id === activeRoomId ? 'true' : undefined}
                onClick={() => dispatch({ type: 'ROOM_SELECTED', roomId: room.id })}
              >
                <strong>{room.name}</strong>
                <span>{room.topic}</span>
                {rooms[room.id].status === 'SUCCESS' && <span>{rooms[room.id].items.length} messages loaded</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="agent-status">
          AI agent tool <code>sendSupportMessage</code>: {AGENT_LABEL[agent.mode]}
        </p>
      </nav>
    </>
  )
}