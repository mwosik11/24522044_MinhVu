import { createContext, use, useId, useReducer, type Dispatch, type FormEvent, type ReactNode } from 'react';
import { EvidenceSchema, type Evidence } from '@s3t/contracts';
import { useAuthActions, useAuthState } from '../../auth/useAuth';
import { api, ApiRequestError } from '../../lib/api';
import { evidenceFormReducer, initialEvidenceForm, issuesToFields, validateEvidence, type EvidenceFormEvent, type EvidenceFormState } from './evidenceFormMachine';
import formStyles from './Dossiers.module.css';

/** FormContext: fields read state and send events without prop drilling. */
const FormContext = createContext<{ state: EvidenceFormState; send: Dispatch<EvidenceFormEvent> } | null>(null);
function useForm() {
  const form = use(FormContext);
  if (!form) throw new Error('Field must be inside <EvidenceForm>');
  return form;
}

function Field({ name, label, children }: { name: 'kind' | 'title' | 'sourceUrl'; label: string; children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode }) {
  const { state } = useForm();
  const id = useId();
  const error = state.fieldErrors[name];
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, describedBy: error ? `${id}-error` : undefined, invalid: Boolean(error) })}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function EvidenceForm({ dossierId, onAdded }: { dossierId: string; onAdded(evidence: Evidence): void }) {
  const auth = useAuthState();
  const { getIdToken } = useAuthActions();
  const [state, send] = useReducer(evidenceFormReducer, crypto.randomUUID(), initialEvidenceForm);
  if (auth.status !== 'signed-in') {
    return (
      <p className="card" data-track="civic">
        Sign in to add evidence.
      </p>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = validateEvidence(state);
    if (!result.ok) return send({ type: 'invalid', fieldErrors: result.fieldErrors });
    send({ type: 'submit' });
    try {
      const evidence = await api.post(`/dossiers/${encodeURIComponent(dossierId)}/evidence`, result.input, EvidenceSchema, { token: await getIdToken() });
      send({ type: 'succeeded' });
      onAdded(evidence);
    } catch (cause) {
      if (cause instanceof ApiRequestError) send({ type: 'failed', message: cause.message, fieldErrors: issuesToFields(cause.issues) });
      else send({ type: 'failed', message: 'Network error, try again (your submission will not be duplicated)' });
    }
  }

  const change = (field: keyof EvidenceFormState['values']) => (event: { target: { value: string } }) => send({ type: 'change', field, value: event.target.value });

  return (
    <FormContext value={{ state, send }}>
      <form className={`card ${formStyles.form}`} data-track="civic" onSubmit={(event) => void submit(event)} noValidate aria-busy={state.phase === 'submitting'}>
        <h2>Add evidence</h2>
        <Field name="kind" label="Type">
          {({ id, describedBy, invalid }) => (
            <select id={id} value={state.values.kind} onChange={change('kind')} aria-describedby={describedBy} aria-invalid={invalid || undefined}>
              <option value="document">Document</option>
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="testimony">Testimony</option>
            </select>
          )}
        </Field>
        <Field name="title" label="Title">
          {({ id, describedBy, invalid }) => <input id={id} value={state.values.title} onChange={change('title')} aria-describedby={describedBy} aria-invalid={invalid || undefined} />}
        </Field>
        <Field name="sourceUrl" label="Source URL (https)">
          {({ id, describedBy, invalid }) => (
            <input id={id} type="url" inputMode="url" value={state.values.sourceUrl} onChange={change('sourceUrl')} aria-describedby={describedBy} aria-invalid={invalid || undefined} />
          )}
        </Field>
        <div aria-live="polite">
          {state.message && <p className={state.phase === 'error' ? 'field-error' : 'hint'}>{state.message}</p>}
        </div>
        <div className="actions">
          <button type="submit" className="primary" disabled={state.phase === 'submitting'}>
            {state.phase === 'submitting' ? 'Saving…' : 'Add evidence'}
          </button>
          {state.phase === 'success' && (
            <button type="button" onClick={() => send({ type: 'reset', clientRequestId: crypto.randomUUID() })}>
              Add another
            </button>
          )}
        </div>
      </form>
    </FormContext>
  );
}
