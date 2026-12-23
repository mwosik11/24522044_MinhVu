import { describe, expect, it } from 'vitest';
import { evidenceFormReducer, initialEvidenceForm, issuesToFields, validateEvidence } from '../src/features/dossiers/evidenceFormMachine';
import { uuid } from './fixtures';

describe('evidence form state machine', () => {
  it('validates with the shared contract and reports field errors', () => {
    const state = evidenceFormReducer(initialEvidenceForm(uuid(1)), { type: 'change', field: 'sourceUrl', value: 'javascript:alert(1)' });
    const result = validateEvidence(state);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.fieldErrors).sort()).toEqual(['sourceUrl', 'title']);
  });
  it('editing a field clears its error; submit is ignored while submitting', () => {
    let state = evidenceFormReducer(initialEvidenceForm(uuid(1)), { type: 'invalid', fieldErrors: { title: 'At least 3 characters' } });
    state = evidenceFormReducer(state, { type: 'change', field: 'title', value: 'Fence photo' });
    expect(state.fieldErrors).toEqual({});
    state = evidenceFormReducer(state, { type: 'submit' });
    expect(evidenceFormReducer(state, { type: 'submit' })).toBe(state);
    expect(evidenceFormReducer(state, { type: 'change', field: 'title', value: 'x' })).toBe(state);
  });
  it('keeps the clientRequestId across a failed attempt (retry is deduplicated) and renews it on reset', () => {
    let state = evidenceFormReducer(initialEvidenceForm(uuid(1)), { type: 'submit' });
    state = evidenceFormReducer(state, { type: 'failed', message: 'Network error' });
    expect(state).toMatchObject({ phase: 'error', clientRequestId: uuid(1) });
    state = evidenceFormReducer(state, { type: 'reset', clientRequestId: uuid(2) });
    expect(state).toMatchObject({ phase: 'editing', clientRequestId: uuid(2), values: { title: '' } });
  });
  it('maps API issues onto fields', () => {
    expect(issuesToFields([{ path: 'sourceUrl', message: 'Invalid URL' }, { path: 'other', message: 'x' }])).toEqual({ sourceUrl: 'Invalid URL' });
  });
});
