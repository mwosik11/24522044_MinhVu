import { memo, useId, useState } from 'react'
import { postMessage } from '../api/chatApi.js'
import { MESSAGE_MAX_LENGTH } from '../constants.js'
import { useAppDispatch } from '../context/useApp.js'

// memo + dispatch-only context: the input does NOT re-render when live messages arrive
// (its only prop, roomId, does not change) → typing is never interrupted.
export const Composer = memo(function Composer({ roomId, roomName }) {
  const inputId = useId()
  const counterId = useId()
  const dispatch = useAppDispatch()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const trimmed = text.trim()

  const send = async () => {
    if (!trimmed || sending) return
    setSending(true)
    setError('')
    try {
      const message = await postMessage(roomId, { text: trimmed })
      // Show it immediately; the Change Stream echo via Pusher is de-duplicated by _id in the reducer
      dispatch({ type: 'MESSAGE_RECEIVED', message })
      setText('')
    } catch (err) {
      setError(err.status === 401 ? 'Your session expired — please sign in again.' : err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        Message to {roomName}
      </label>
      <textarea
        id={inputId}
        className="composer__input"
        rows={2}
        value={text}
        maxLength={MESSAGE_MAX_LENGTH}
        placeholder={`Message ${roomName}`}
        aria-describedby={counterId}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Enter sends, Shift+Enter adds a new line, IME composition (Vietnamese input) is respected
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault()
            send()
          }
        }}
      />
      <button type="submit" className="btn btn--primary chat-send-btn" disabled={!trimmed || sending}>
        {sending ? 'Sending…' : 'Send'}
      </button>
      <p id={counterId} className="composer__meta">
        {text.length}/{MESSAGE_MAX_LENGTH} · Enter to send, Shift+Enter for a new line
      </p>
      {error && (
        <p role="alert" className="composer__error">
          {error}
        </p>
      )}
    </form>
  )
})