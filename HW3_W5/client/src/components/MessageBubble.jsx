import { memo } from 'react'

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

// memo: an existing bubble never re-renders when new messages arrive (same object reference from the reducer)
export const MessageBubble = memo(function MessageBubble({ message, isOwn }) {
  return (
    <li className={`bubble-row ${isOwn ? 'bubble-row--own' : ''}`}>
      <article className={`chat-bubble ${isOwn ? 'chat-bubble--own' : ''}`} aria-label={`Message from ${message.senderName}`}>
        <header className="chat-bubble__meta">
          <strong>{isOwn ? 'You' : message.senderName}</strong>
          {message.via === 'agent' && <span className="chat-bubble__tag">via AI agent</span>}
          <time dateTime={message.createdAt}>{timeFmt.format(new Date(message.createdAt))}</time>
        </header>
        {/* Plain text: React escapes it — never dangerouslySetInnerHTML for chat content */}
        <p className="chat-bubble__text">{message.text}</p>
      </article>
    </li>
  )
})