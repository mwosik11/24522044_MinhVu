import { createContext, type Dispatch } from 'react';
import type { PulseAction, PulseState } from './pulseReducer';

/** Split Context: state and dispatch are separate so dispatch-only consumers never re-render on state changes. */
export const PulseStateContext = createContext<PulseState | null>(null);
export const PulseDispatchContext = createContext<Dispatch<PulseAction> | null>(null);
