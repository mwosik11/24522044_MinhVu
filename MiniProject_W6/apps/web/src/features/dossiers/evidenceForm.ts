import { AddEvidenceInputSchema, toIssues, type AddEvidenceInput } from '@s3t/contracts';

/** Form state machine (Lab 4): editing → submitting → success | error, with field-level messages. */
export interface EvidenceFormState {
  phase: 'editing' | 'submitting' | 'success' | 'error';
  values: { kind: AddEvidenceInput['kind']; title: string; sourceUrl: string };
  fieldErrors: Partial<Record<'kind' | 'title' | 'sourceUrl', string>>;
  message: string | null;
  /** Kept across retries of the same submission so the API can deduplicate it. */
  clientRequestId: string;
}

export type EvidenceFormEvent =
  | { type: 'change'; field: keyof EvidenceFormState['values']; value: string }
  | { type: 'submit' }
  | { type: 'invalid'; fieldErrors: EvidenceFormState['fieldErrors'] }
  | { type: 'succeeded' }
  | { type: 'failed'; message: string; fieldErrors?: EvidenceFormState['fieldErrors'] }
  | { type: 'reset'; clientRequestId: string };

export const initialEvidenceForm = (clientRequestId: string): EvidenceFormState => ({
  phase: 'editing',
  values: { kind: 'document', title: '', sourceUrl: '' },
  fieldErrors: {},
  message: null,
  clientRequestId
});

export function evidenceFormReducer(state: EvidenceFormState, event: EvidenceFormEvent): EvidenceFormState {
  switch (event.type) {
    case 'change': {
      if (state.phase === 'submitting') return state;
      const { [event.field]: _cleared, ...fieldErrors } = state.fieldErrors;
      return { ...state, phase: 'editing', values: { ...state.values, [event.field]: event.value }, fieldErrors, message: null };
    }
    case 'submit':
      return state.phase === 'submitting' ? state : { ...state, phase: 'submitting', message: null };
    case 'invalid':
      return { ...state, phase: 'editing', fieldErrors: event.fieldErrors };
    case 'succeeded':
      return { ...state, phase: 'success', message: 'Evidence added. A moderator will verify it.' };
    case 'failed':
      return { ...state, phase: 'error', message: event.message, fieldErrors: event.fieldErrors ?? state.fieldErrors };
    case 'reset':
      return initialEvidenceForm(event.clientRequestId);
  }
}

/** Client-side validation with the same contract the API enforces. */
export function validateEvidence(state: EvidenceFormState): { ok: true; input: AddEvidenceInput } | { ok: false; fieldErrors: EvidenceFormState['fieldErrors'] } {
  const parsed = AddEvidenceInputSchema.safeParse({ ...state.values, clientRequestId: state.clientRequestId });
  if (parsed.success) return { ok: true, input: parsed.data };
  return { ok: false, fieldErrors: issuesToFields(toIssues(parsed.error)) };
}

export function issuesToFields(issues: Array<{ path: string; message: string }>): EvidenceFormState['fieldErrors'] {
  const fields: EvidenceFormState['fieldErrors'] = {};
  for (const issue of issues) {
    const field = issue.path.split('.')[0];
    if ((field === 'kind' || field === 'title' || field === 'sourceUrl') && !fields[field]) fields[field] = issue.message;
  }
  return fields;
}
