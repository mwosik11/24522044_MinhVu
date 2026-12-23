import { useEffect, useRef, useSyncExternalStore } from 'react';
import { consentStore } from './consent';
import styles from './ConsentDialog.module.css';

/** Native <dialog> (focus trap, Esc, inert background for free). Esc / Deny never perform the action. */
export function ConsentDialog() {
  const request = useSyncExternalStore(consentStore.subscribe, consentStore.getSnapshot, () => null);
  const ref = useRef<HTMLDialogElement>(null);
  const denyRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (request && !dialog.open) {
      dialog.showModal();
      denyRef.current?.focus(); // safe default: Enter on an unread dialog denies
    } else if (!request && dialog.open) {
      dialog.close();
    }
  }, [request]);

  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby="consent-title" aria-describedby="consent-details" onCancel={() => consentStore.resolve(false)}>
      {request && (
        <>
          <h2 id="consent-title">An AI agent wants to act for you</h2>
          <p className={styles.tool}>
            Tool: <code>{request.tool}</code>
          </p>
          <div id="consent-details">
            <p>{request.title}</p>
            <ul>
              {request.details.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div className={styles.actions}>
            <button ref={denyRef} type="button" onClick={() => consentStore.resolve(false)}>
              Deny
            </button>
            <button type="button" className="primary" onClick={() => consentStore.resolve(true)}>
              Approve
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
