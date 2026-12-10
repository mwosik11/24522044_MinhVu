import { useAppState } from '../context/useApp.js'
import { useRealtimeRoom } from '../hooks/useRealtimeRoom.js'
import { useRoomHistory } from '../hooks/useRoomHistory.js'
import { useWebMcpChatTools } from '../hooks/useWebMcpChatTools.js'

// Renders nothing: wires the active room to Pusher + history, and registers the WebMCP tool.
// It re-renders on state changes, but its effects only re-run when activeRoomId changes.
export function RoomBridge() {
  const { activeRoomId } = useAppState()
  useRoomHistory(activeRoomId)
  useRealtimeRoom(activeRoomId)
  useWebMcpChatTools()
  return null
}