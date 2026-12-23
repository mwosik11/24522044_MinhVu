import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { config } from '../lib/config';
import { AuthActionsContext, AuthStateContext, type AuthActions, type AuthState } from './authContext';
import type * as FirebaseModule from './firebase';

/**
 * E2E builds (`vite build --mode e2e`) use a fixed test identity so Playwright can exercise signed-in
 * flows against the mock API. This branch is compiled out of production bundles (MODE is static).
 */
const E2E = import.meta.env.MODE === 'e2e';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(E2E ? { status: 'signed-out', user: null } : config.firebase ? { status: 'loading', user: null } : { status: 'unavailable', user: null });
  const [firebase, setFirebase] = useState<typeof FirebaseModule | null>(null);
  // E2E identity: a token exists only while "signed in", exactly like Firebase's currentUser.
  const e2eSignedIn = useRef(false);

  useEffect(() => {
    if (E2E || !config.firebase) return;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    // Firebase is loaded on demand so it never blocks the first paint (LCP).
    void import('./firebase').then((module) => {
      if (cancelled) return;
      setFirebase(module);
      unsubscribe = module.onUserChanged((user) => setState(user ? { status: 'signed-in', user } : { status: 'signed-out', user: null }));
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const actions = useMemo<AuthActions>(
    () =>
      E2E
        ? {
            signIn: async () => {
              e2eSignedIn.current = true;
              setState({ status: 'signed-in', user: { uid: 'e2e-user', name: 'E2E Fan' } });
            },
            signOut: async () => {
              e2eSignedIn.current = false;
              setState({ status: 'signed-out', user: null });
            },
            getIdToken: async () => (e2eSignedIn.current ? 'e2e-token' : null)
          }
        : {
            signIn: async () => {
              await firebase?.signInWithGoogle();
            },
            signOut: async () => {
              await firebase?.signOutUser();
            },
            getIdToken: async () => (firebase ? firebase.currentIdToken() : null)
          },
    [firebase]
  );

  return (
    <AuthActionsContext value={actions}>
      <AuthStateContext value={state}>{children}</AuthStateContext>
    </AuthActionsContext>
  );
}
