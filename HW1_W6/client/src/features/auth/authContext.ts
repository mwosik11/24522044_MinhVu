import { createContext, useContext } from 'react';
import type { TokenProvider } from '../../lib/apiClient';

export interface SessionUser {
  uid: string;
  displayName: string;
  photoURL: string | null;
}

export interface AuthState {
  /** false until Firebase has restored (or ruled out) a persisted session */
  ready: boolean;
  /** false when no Firebase web config was provided */
  enabled: boolean;
  user: SessionUser | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: TokenProvider;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}