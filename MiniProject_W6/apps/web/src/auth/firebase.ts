import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { config } from '../lib/config';
import type { SignedInUser } from './authContext';

if (!config.firebase) throw new Error('Firebase web config is missing (VITE_FIREBASE_*)');
const auth = getAuth(initializeApp(config.firebase));

export function onUserChanged(listener: (user: SignedInUser | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => listener(user ? { uid: user.uid, name: user.displayName ?? user.email?.split('@')[0] ?? 'Fan' } : null));
}

export async function signInWithGoogle(): Promise<void> {
  await signInWithPopup(auth, new GoogleAuthProvider());
}

export const signOutUser = () => signOut(auth);

/** Firebase refreshes the token when it is close to expiry. */
export const currentIdToken = async () => (auth.currentUser ? auth.currentUser.getIdToken() : null);
