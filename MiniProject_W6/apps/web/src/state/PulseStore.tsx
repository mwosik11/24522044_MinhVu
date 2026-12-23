import { useReducer, type ReactNode } from 'react';
import { PulseDispatchContext, PulseStateContext } from './pulseContext';
import { initialPulseState, pulseReducer, type PulseState } from './pulseReducer';

export function PulseProvider({ children, initial = initialPulseState }: { children: ReactNode; initial?: PulseState }) {
  const [state, dispatch] = useReducer(pulseReducer, initial);
  return (
    <PulseDispatchContext value={dispatch}>
      <PulseStateContext value={state}>{children}</PulseStateContext>
    </PulseDispatchContext>
  );
}
