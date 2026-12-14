import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut, type Auth } from 'firebase/auth';
import { firebaseAuth, googleProvider } from '../../lib/firebase';
import { AuthContext, type AuthState, type SessionUser } from './authContext';

interface Props {
  children: ReactNode;
  /** Injectable for tests; defaults to the app's Firebase Auth instance */
  auth?: Auth | null;
}

export function AuthProvider({ children, auth = firebaseAuth }: Props) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(auth === null);

  // Subscribe ONCE per auth instance. The legacy deck re-subscribed on every keystroke
  // via useEffect([user, username]); auth state has nothing to do with form input.
  useEffect(() => {
    if (!auth) return undefined;
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setUser(
        fbUser
          ? {
              uid: fbUser.uid,
              displayName: fbUser.displayName ?? fbUser.email?.split('@')[0] ?? 'Ẩn danh',
              photoURL: fbUser.photoURL,
            }
          : null,
      );
      setReady(true);
    });
    return unsubscribe;
  }, [auth]);

  const signIn = useCallback(async () => {
    if (!auth) throw new Error('Firebase chưa được cấu hình');
    await signInWithPopup(auth, googleProvider);
  }, [auth]);

  const signOut = useCallback(async () => {
    if (auth) await firebaseSignOut(auth);
  }, [auth]);

  // Always read the token at call time: Firebase refreshes it transparently
  const getIdToken = useCallback(async () => (auth?.currentUser ? auth.currentUser.getIdToken() : null), [auth]);

  const value = useMemo<AuthState>(
    () => ({ ready, enabled: auth !== null, user, signIn, signOut, getIdToken }),
    [ready, auth, user, signIn, signOut, getIdToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}