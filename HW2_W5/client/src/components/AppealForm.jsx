import { useId, useState } from 'react'
import { stageAppealDraft } from '../api/evidenceApi.js'
import { draftAppealInput, formatZodIssues } from '../agent/schemas.js'
import { detectInjection } from '../agent/sanitize.js'
import { useAppDispatch, useAppState } from '../context/useApp.js'

// Human path: the person typing and pressing "Stage draft" IS the consent, so no extra dialog here.
// Same Zod schema as the agent tool → humans and agents get identical validation.
export function AppealForm() {
  const textId = useId()
  const quoteId = useId()
  const hintId = useId()
  const { reels, selectedReelId } = useAppState()
  const dispatch = useAppDispatch()
  const [appealText, setAppealText] = useState('')
  const [supportingQuote, setSupportingQuote] = useState('')
  const [feedback, setFeedback] = useState({ kind: 'idle', message: '' })

  const reel = reels.items.find((r) => r._id === selectedReelId)
  const liveFlags = detectInjection(appealText, supportingQuote) // derived during render

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!reel) return
    const parsed = draftAppealInput.safeParse({
      reelId: reel._id,
      playerTag: reel.player,
      appealText,
      supportingQuote: supportingQuote || undefined,
    })
    if (!parsed.success) {
      setFeedback({ kind: 'error', message: formatZodIssues(parsed.error) })
      return
    }
    setFeedback({ kind: 'pending', message: 'Staging draft…' })
    try {
      const draft = await stageAppealDraft({ ...parsed.data, source: 'human', consentedAt: new Date().toISOString() })
      dispatch({ type: 'DRAFT_STAGED', draft })
      setAppealText('')
      setSupportingQuote('')
      setFeedback({ kind: 'success', message: 'Draft staged.' })
    } catch (err) {
      setFeedback({ kind: 'error', message: err.message })
    }
  }

  return (
    <form className="panel appeal-form" onSubmit={handleSubmit} aria-labelledby="appeal-heading" noValidate>
      <h2 id="appeal-heading">Draft an appeal {reel ? `for ${reel.player}` : ''}</h2>

      <p className="field">
        <label htmlFor={textId}>Appeal text (40–1200 characters)</label>
        <textarea
          id={textId}
          rows={5}
          value={appealText}
          maxLength={1200}
          aria-describedby={hintId}
          onChange={(e) => setAppealText(e.target.value)}
        />
      </p>
      <p className="field">
        <label htmlFor={quoteId}>Supporting quote from community chat (optional)</label>
        <input id={quoteId} value={supportingQuote} maxLength={280} onChange={(e) => setSupportingQuote(e.target.value)} />
      </p>

      <p id={hintId} className="note">
        {appealText.length}/1200 characters · reel: {reel ? reel.title : 'none selected'}
      </p>
      {liveFlags.length > 0 && (
        <p className="warning">Possible prompt-injection markers: {liveFlags.join(', ')}</p>
      )}

      <button type="submit" className="btn btn--primary" disabled={!reel || feedback.kind === 'pending'}>
        Stage draft
      </button>
      <p role="status" aria-live="polite" className={`feedback feedback--${feedback.kind}`}>
        {feedback.message}
      </p>
    </form>
  )
}