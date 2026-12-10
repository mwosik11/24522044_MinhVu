import { ROOMS } from '../constants.js'
import { useAppState } from '../context/useApp.js'
import { Composer } from './Composer.jsx'
import { MessageList } from './MessageList.jsx'

export function RoomPanel() {
  const { activeRoomId, rooms, auth } = useAppState()
  const room = ROOMS.find((r) => r.id === activeRoomId)

  return (
    <section className="chat-room" aria-labelledby="room-title">
      <header className="chat-room__header">
        <h2 id="room-title">{room.name}</h2>
        <p>{room.topic}</p>
      </header>
      <MessageList roomId={activeRoomId} room={rooms[activeRoomId]} currentUid={auth.user.uid} />
      <Composer roomId={activeRoomId} roomName={room.name} />
    </section>
  )
}