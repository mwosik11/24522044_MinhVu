import { useState } from 'react'
import { endorseReel } from '../api/reelsApi.js'
import { useAppDispatch } from '../context/useApp.js'

export function EndorseButton({ reel }) {
  const dispatch = useAppDispatch()
  const [inFlight, setInFlight] = useState(false)
  const [notice, setNotice] = useState('')

  const handleEndorse = async () => {
    // In-flight lock: a fast double-click never fires two requests
    if (inFlight || reel.endorsedByMe) return
    setInFlight(true)
    setNotice('')
    try {
      const updated = await endorseReel(reel._id)
      dispatch({ type: 'ENDORSE_SUCCEEDED', reelId: reel._id, endorsements: updated.endorsements })
      setNotice('Appeal signed for this clip.')
    } catch (err) {
      if (err.status === 409) {
        dispatch({ type: 'ENDORSE_CONFLICT', reelId: reel._id, endorsements: err.body?.endorsements })
        setNotice('You have already signed for this clip.')
      } else {
        setNotice(`Signing failed: ${err.message}`)
      }
    } finally {
      setInFlight(false)
    }
  }

  return (
    <p className="endorse">
      <button
        type="button"
        className="btn btn--primary"
        aria-pressed={Boolean(reel.endorsedByMe)}
        disabled={inFlight || reel.endorsedByMe}
        onClick={handleEndorse}
      >
        <span aria-hidden="true">✊ </span>
        {reel.endorsedByMe ? 'Signed' : inFlight ? 'Sending…' : 'Sign appeal'}
        <span className="endorse__count"> · {reel.endorsements}</span>
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {notice}
      </span>
    </p>
  )
}