import { use, type Dispatch } from 'react';
import { PulseDispatchContext, PulseStateContext } from './pulseContext';
import type { PulseAction, PulseState } from './pulseReducer';

export function usePulseState(): PulseState {
  const state = use(PulseStateContext);
  if (!state) throw new Error('usePulseState must be used inside <PulseProvider>');
  return state;
}

export function usePulseDispatch(): Dispatch<PulseAction> {
  const dispatch = use(PulseDispatchContext);
  if (!dispatch) throw new Error('usePulseDispatch must be used inside <PulseProvider>');
  return dispatch;
}
