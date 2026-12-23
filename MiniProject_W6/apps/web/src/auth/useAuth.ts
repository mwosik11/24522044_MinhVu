import { use } from 'react';
import { AuthActionsContext, AuthStateContext, type AuthActions } from './authContext';

export const useAuthState = () => use(AuthStateContext);

export function useAuthActions(): AuthActions {
  const actions = use(AuthActionsContext);
  if (!actions) throw new Error('useAuthActions must be used inside <AuthProvider>');
  return actions;
}
