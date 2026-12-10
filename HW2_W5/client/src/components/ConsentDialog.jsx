import { useEffect, useId, useRef, useSyncExternalStore } from 'react'
import { getPendingConsent, resolveConsent, subscribeConsent } from '../agent/consent.js'

// Native <dialog> + showModal(): focus trap, Esc handling and inert background for free.
export function ConsentDialog() {
  const pending = useSyncExternalStore(subscribeConsent, getPendingConsent)
  const dialogRef = useRef(null)
  const titleId = useId()

  // Sync the external dialog API with the store (legitimate effect: imperative DOM API)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (pending && !dialog.open) dialog.showModal()
    if (!pending && dialog.open) dialog.close()
  }, [pending])

  return (
    <dialog
      ref={dialogRef}
      className="consent"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault() // Esc = explicit "Reject"
        resolveConsent(false)
      }}
    >
      {pending && (
        <>
          <h2 id={titleId}>Approve AI agent action?</h2>
          <p>{pending.reason}</p>
          <p>
            Tool: <code>{pending.tool}</code>
          </p>

          {pending.warnings.length > 0 && (
            <p className="warning" role="alert">
              Possible prompt injection detected: {pending.warnings.join(', ')}. Read the text carefully.
            </p>
          )}

          <dl className="consent__payload">
            <dt>Player</dt>
            <dd>{pending.payload.playerTag}</dd>
            <dt>Reel</dt>
            <dd>
              <code>{pending.payload.reelId}</code>
            </dd>
            <dt>Appeal text (sanitized)</dt>
            <dd className="consent__text">{pending.payload.appealText}</dd>
            {pending.payload.supportingQuote && (
              <>
                <dt>Supporting quote (untrusted)</dt>
                <dd className="consent__text">{pending.payload.supportingQuote}</dd>
              </>
            )}
          </dl>

          <p className="note">Approving only stages a draft. Nothing is published.</p>

          <menu className="consent__actions">
            <li>
              {/* Safe default: focus lands on Reject */}
              <button type="button" className="btn btn--ghost" autoFocus onClick={() => resolveConsent(false)}>
                Reject
              </button>
            </li>
            <li>
              <button type="button" className="btn btn--primary" onClick={() => resolveConsent(true)}>
                Approve &amp; stage draft
              </button>
            </li>
          </menu>
        </>
      )}
    </dialog>
  )
}