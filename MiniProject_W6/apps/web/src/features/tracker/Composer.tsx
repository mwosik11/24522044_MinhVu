import { useId, useState, type FormEvent } from 'react';
import { CreatePostInputSchema, PostSchema, type Post } from '@s3t/contracts';
import { useAuthActions, useAuthState } from '../../auth/useAuth';
import { api, ApiRequestError } from '../../lib/api';
import { usePulseDispatch } from '../../state/usePulse';

/** Optimistic composer: the reaction appears instantly, is reconciled by clientRequestId, rolled back on error. */
export function Composer() {
  const auth = useAuthState();
  const { getIdToken } = useAuthActions();
  const dispatch = usePulseDispatch();
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  if (auth.status !== 'signed-in') {
    return (
      <p className="card" data-track="club">
        Sign in to post a matchday reaction.
      </p>
    );
  }
  const user = auth.user;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = CreatePostInputSchema.safeParse({ body, clientRequestId: crypto.randomUUID() });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid reaction');
      return;
    }
    setError(null);
    setBusy(true);
    const optimistic: Post = { id: `pending-${parsed.data.clientRequestId}`, authorUid: user.uid, authorName: user.name, createdAt: new Date().toISOString(), ...parsed.data };
    dispatch({ type: 'feed/upserted', post: optimistic });
    try {
      const token = await getIdToken();
      const saved = await api.post('/posts', parsed.data, PostSchema, { token });
      dispatch({ type: 'feed/upserted', post: saved });
      setBody('');
    } catch (cause) {
      dispatch({ type: 'feed/removed', clientRequestId: parsed.data.clientRequestId });
      setError(cause instanceof ApiRequestError ? cause.message : 'Could not post, try again');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="card" data-track="club" noValidate>
      <div className="field">
        <label htmlFor={`${id}-body`}>Your matchday reaction</label>
        <textarea id={`${id}-body`} rows={3} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} aria-describedby={`${id}-count${error ? ` ${id}-error` : ''}`} aria-invalid={error ? true : undefined} />
        <p id={`${id}-count`} className="hint">
          {body.length}/500
        </p>
        {error && (
          <p id={`${id}-error`} className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <button type="submit" className="primary" disabled={busy}>
        {busy ? 'Posting…' : 'Post reaction'}
      </button>
    </form>
  );
}
