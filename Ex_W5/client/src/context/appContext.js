// [LAB5][Ex 0.1] Split Context objects + consumer hooks (kept apart from AppProvider.jsx so Fast Refresh works)
import { createContext, useContext } from 'react';

export const AppStateContext = createContext(null);
export const AppDispatchContext = createContext(null);

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (ctx === null) throw new Error('useAppState must be used inside <AppProvider>');
  return ctx;
}

export function useAppDispatch() {
  const ctx = useContext(AppDispatchContext);
  if (ctx === null) throw new Error('useAppDispatch must be used inside <AppProvider>');
  return ctx;
}
