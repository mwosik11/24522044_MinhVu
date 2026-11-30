// [LAB5][Sprint 2] Ký ủng hộ — optimistic UI, đối soát với kết quả $inc của server, tự hoàn tác khi lỗi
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
      setError(`Không ghi nhận được (${err.message}) — đã hoàn tác.`);
    } finally {
      setPending((p) => p - 1);
    }
  };

  return (
    <span className="endorse">
      <button type="button" className="icon-btn" aria-label="Ký ủng hộ reel này" onClick={endorse}>
        <ThumbsUp aria-hidden="true" size={20} />
      </button>
      <output aria-live="polite">{serverCount + pending}</output>
      {error && <span role="alert" className="endorse__error">{error}</span>}
    </span>
  );
}