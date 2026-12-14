import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { AuthContext, type AuthState } from '../src/features/auth/authContext';

export function authState(overrides: Partial<AuthState> = {}): AuthState {
  return {
    ready: true,
    enabled: true,
    user: { uid: 'alice', displayName: 'Alice', photoURL: null },
    signIn: vi.fn(async () => {}),
    signOut: vi.fn(async () => {}),
    getIdToken: vi.fn(async () => 'token.abc.def'),
    ...overrides,
  };
}

export function withAuth(ui: ReactNode, state: AuthState = authState()) {
  return <AuthContext.Provider value={state}>{ui}</AuthContext.Provider>;
}