import { useState } from 'react';
import { SignPetitionResultSchema, type Petition } from '@s3t/contracts';
import { useAuthActions, useAuthState } from '../../auth/useAuth';
import { api, ApiRequestError } from '../../lib/api';
import { usePulseDispatch, usePulseState } from '../../state/usePulse';
import styles from './Dossiers.module.css';

/** Signature count = max(server snapshot, live Change Stream count); the API does the atomic $inc. */
export function PetitionCard({ petition }: { petition: Petition }) {
  const auth = useAuthState();
  const { getIdToken } = useAuthActions();
  const { signatures } = usePulseState();
  const dispatch = usePulseDispatch();
  const [state, setState] = useState<{ phase: 'idle' | 'signing' | 'signed' | 'already' | 'error'; message?: string }>({ phase: 'idle' });
  const count = Math.max(petition.signatures, signatures[petition.id] ?? 0);
  const percent = Math.min(100, Math.round((count / petition.goal) * 100));

  async function sign() {
    setState({ phase: 'signing' });
    try {
      const result = await api.post(`/petitions/${encodeURIComponent(petition.id)}/sign`, {}, SignPetitionResultSchema, { token: await getIdToken() });
      dispatch({ type: 'petition/count', petitionId: result.petitionId, signatures: result.signatures });
      setState({ phase: result.alreadySigned ? 'already' : 'signed' });
    } catch (cause) {
      setState({ phase: 'error', message: cause instanceof ApiRequestError ? cause.message : 'Could not sign, try again' });
    }
  }

  return (
    <section className={`card ${styles.petition}`} data-track="civic" aria-labelledby={`petition-${petition.id}`}>
      <h2 id={`petition-${petition.id}`}>{petition.title}</h2>
      <p className={styles.tally}>
        <strong aria-live="polite">{count.toLocaleString()}</strong> of {petition.goal.toLocaleString()} signatures
      </p>
      <progress max={petition.goal} value={Math.min(count, petition.goal)} aria-label={`${percent}% of the goal`} />
      {auth.status === 'signed-in' ? (
        <button type="button" className="primary" onClick={() => void sign()} disabled={state.phase === 'signing' || state.phase === 'signed' || state.phase === 'already'}>
          {state.phase === 'signing' ? 'Signing…' : state.phase === 'signed' || state.phase === 'already' ? 'Signed' : 'Sign petition'}
        </button>
      ) : (
        <p className="hint">Sign in to sign this petition.</p>
      )}
      <div aria-live="polite">
        {state.phase === 'signed' && <p className="hint">Thank you — your signature was counted.</p>}
        {state.phase === 'already' && <p className="hint">You had already signed; it was counted once.</p>}
        {state.phase === 'error' && <p className="field-error">{state.message}</p>}
      </div>
    </section>
  );
}
