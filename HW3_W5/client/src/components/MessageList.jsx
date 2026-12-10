import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLoadOlder } from '../hooks/useRoomHistory.js'
import { MessageBubble } from './MessageBubble.jsx'

const NEAR_BOTTOM_PX = 120

export function MessageList({ roomId, room, currentUid }) {
  const scrollerRef = useRef(null)
  const stickToBottomRef = useRef(true)
  const heightBeforeOlderRef = useRef(null) // scrollHeight measured just before "load older"
  const loadOlder = useLoadOlder(roomId)
  const lastMessageId = room.items.at(-1)?._id
  const firstMessageId = room.items[0]?._id

  // Older messages were prepended → keep the reader's position instead of jumping to the very top.
  // useLayoutEffect runs before paint, so there is no visible jump.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (scroller && heightBeforeOlderRef.current !== null) {
      scroller.scrollTop += scroller.scrollHeight - heightBeforeOlderRef.current
      heightBeforeOlderRef.current = null
    }
  }, [firstMessageId])

  // Keep the newest message in view, unless the user scrolled up to read older ones
  // (legitimate effect: synchronizing with the DOM scroll position).
  useEffect(() => {
    const scroller = scrollerRef.current
    if (scroller && stickToBottomRef.current) scroller.scrollTop = scroller.scrollHeight
  }, [lastMessageId, roomId])

  const handleScroll = () => {
    const el = scrollerRef.current
    stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX
  }

  return (
    <div className="message-scroller" ref={scrollerRef} onScroll={handleScroll}>
      {room.hasMore && (
        <button
          type="button"
          className="btn btn--ghost load-older"
          disabled={room.status === 'LOADING'}
          onClick={() => {
            heightBeforeOlderRef.current = scrollerRef.current.scrollHeight
            loadOlder(room.items[0]?.createdAt)
          }}
        >
          Load older messages
        </button>
      )}

      {room.status === 'ERROR' && <p role="alert">Could not load messages: {room.error}</p>}
      {room.status === 'SUCCESS' && room.items.length === 0 && <p className="empty">No messages yet — say hello!</p>}

      {/* role="log" + aria-live="polite": screen readers announce new messages without interrupting */}
      <ol className="message-list" role="log" aria-live="polite" aria-relevant="additions" aria-label="Messages">
        {room.items.map((message) => (
          <MessageBubble key={message._id} message={message} isOwn={message.senderUid === currentUid} />
        ))}
      </ol>
    </div>
  )
}