import { createContext } from 'react';

export interface SignedInUser { uid: string; name: string }
export type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'signed-out'; user: null }
  | { status: 'signed-in'; user: SignedInUser }
  | { status: 'unavailable'; user: null };

export interface AuthActions {
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  /** Fresh Firebase ID token for the API's Bearer guard (null when signed out). */
  getIdToken(): Promise<string | null>;
}

/** Split auth contexts: actions are stable, so action-only consumers never re-render on sign-in. */
export const AuthStateContext = createContext<AuthState>({ status: 'loading', user: null });
export const AuthActionsContext = createContext<AuthActions | null>(null);
