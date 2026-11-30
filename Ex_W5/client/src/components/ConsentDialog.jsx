// [LAB5][Ex 3.2] Human-in-the-loop: native <dialog> instead of window.confirm; content rendered via JSX (auto-escaped, XSS-safe)
import { useEffect, useId, useRef, useState } from 'react';
import { subscribeConsent } from '../lib/consent.js';
import './ConsentDialog.css';

export function ConsentDialog() {
  const titleId = useId();
  const dialogRef = useRef(null);
  const [request, setRequest] = useState(null);

  useEffect(
    () =>
      subscribeConsent((incoming) => {
        setRequest((current) => {
          if (current) {
            incoming.resolve(false); // another request is pending → reject the new one
            return current;
          }
          return incoming;
        });
      }),
    [],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (request && !dialog.open) dialog.showModal();
    if (!request && dialog.open) dialog.close();
  }, [request]);

  const settle = (approved) => {
    request?.resolve(approved);
    setRequest(null);
  };

  return (
    <dialog
      ref={dialogRef}
      className="consent"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        settle(false); // Esc key = decline
      }}
    >
      <h2 id={titleId}>The AI agent needs your confirmation</h2>
      <p className="consent__message">{request?.message}</p>
      <p className="consent__actions">
        <button type="button" className="btn" autoFocus onClick={() => settle(false)}>Decline</button>
        <button type="button" className="btn consent__approve" onClick={() => settle(true)}>Approve &amp; send</button>
      </p>
    </dialog>
  );
}