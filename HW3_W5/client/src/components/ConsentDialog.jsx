import { useEffect, useId, useRef, useSyncExternalStore } from 'react'
import { getPendingConsent, resolveConsent, subscribeConsent } from '../agent/consent.js'

// Native <dialog> + showModal(): focus trap, Esc handling and inert background for free.
export function ConsentDialog() {
  const pending = useSyncExternalStore(subscribeConsent, getPendingConsent)
  const dialogRef = useRef(null)
  const titleId = useId()

  // Sync the imperative dialog API with the store (legitimate effect)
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
          <h2 id={titleId}>Approve AI agent message?</h2>
          <p>{pending.reason}</p>
          <dl className="consent__payload">
            <dt>Room</dt>
            <dd>{pending.roomName}</dd>
            <dt>Message</dt>
            <dd className="consent__text">{pending.text}</dd>
          </dl>
          <p className="note">It will appear under your name, labelled “via AI agent”.</p>
          <menu className="consent__actions">
            <li>
              {/* Safe default: focus lands on Reject */}
              <button type="button" className="btn btn--ghost" autoFocus onClick={() => resolveConsent(false)}>
                Reject
              </button>
            </li>
            <li>
              <button type="button" className="btn btn--primary" onClick={() => resolveConsent(true)}>
                Approve &amp; post
              </button>
            </li>
          </menu>
        </>
      )}
    </dialog>
  )
}