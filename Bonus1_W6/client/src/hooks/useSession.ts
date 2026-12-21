import { useEffect, useState } from 'react';
import { DEMO_MODE, isFirebaseConfigured, signIn, signOutUser, subscribeToSession, type SessionUser } from '../lib/auth';

export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(DEMO_MODE);

  useEffect(() => subscribeToSession((next) => {
    setUser(next);
    setReady(true);
  }), []);

  return {
    user,
    ready,
    mode: DEMO_MODE ? 'demo' as const : 'firebase' as const,
    firebaseConfigured: isFirebaseConfigured(),
    signIn,
    signOut: signOutUser,
  };
}
