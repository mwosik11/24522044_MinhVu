// [LAB5][Sprint 2] Endorse button — optimistic UI, reconciled with the server's atomic $inc, auto-rollback on error
import { useState } from 'react';
import { ThumbsUp } from 'lucide-react';
import { sendJSON } from '../lib/api.js';

export function EndorseButton({ reelId, initialCount = 0 }) {
  const [serverCount, setServerCount] = useState(initialCount);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState(null);

  const endorse = async () => {
    setError(null);
    setPending((p) => p + 1);
    try {
      const updated = await sendJSON(`/api/v2/reels/${reelId}/endorse`, { method: 'PATCH' });
      setServerCount((c) => Math.max(c, updated.endorsements));
    } catch (err) {
      setError(`Could not record endorsement (${err.message}) — rolled back.`);
    } finally {
      setPending((p) => p - 1);
    }
  };

  return (
    <span className="endorse">
      <button type="button" className="icon-btn" aria-label="Endorse this reel" onClick={endorse}>
        <ThumbsUp aria-hidden="true" size={20} />
      </button>
      <output aria-live="polite">{serverCount + pending}</output>
      {error && <span role="alert" className="endorse__error">{error}</span>}
    </span>
  );
}