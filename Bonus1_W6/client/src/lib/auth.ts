import type { Auth, User } from 'firebase/auth';

/**
 * Two auth modes:
 *  - demo (VITE_DEMO_MODE=true): local development only; the API trusts X-Demo-User
 *    (the server ignores it when NODE_ENV=production).
 *  - firebase: real email/password sign-in; every write carries a Firebase ID token that
 *    Express verifies with firebase-admin. The SDK is loaded lazily, so demo builds stay small.
 */
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';
export const DEMO_USER_UID = import.meta.env.VITE_DEMO_USER || 'demo-user';

export interface SessionUser {
  uid: string;
  email: string | null;
}

/** No signed-in user yet: writes wait in the outbox instead of failing permanently. */
export class AuthRequiredError extends Error {
  readonly retryable = true;
  constructor(message = 'Sign in to publish and synchronize posts.') {
    super(message);
    this.name = 'AuthRequiredError';
  }
}

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);
}

let authPromise: Promise<Auth> | null = null;
function loadFirebaseAuth(): Promise<Auth> {
  if (!isFirebaseConfigured()) return Promise.reject(new Error('Firebase is not configured (VITE_FIREBASE_* variables are missing).'));
  authPromise ??= Promise.all([import('firebase/app'), import('firebase/auth')]).then(([app, auth]) => {
    const firebaseApp = app.getApps()[0] ?? app.initializeApp(firebaseConfig);
    return auth.getAuth(firebaseApp);
  });
  return authPromise;
}

const toSession = (user: User | null): SessionUser | null => (user ? { uid: user.uid, email: user.email } : null);

export function subscribeToSession(listener: (user: SessionUser | null) => void): () => void {
  if (DEMO_MODE) {
    listener({ uid: DEMO_USER_UID, email: null });
    return () => undefined;
  }
  let unsubscribe: () => void = () => undefined;
  let cancelled = false;
  void loadFirebaseAuth()
    .then(async (auth) => {
      const { onAuthStateChanged } = await import('firebase/auth');
      if (!cancelled) unsubscribe = onAuthStateChanged(auth, (user) => listener(toSession(user)));
    })
    .catch(() => listener(null));
  return () => {
    cancelled = true;
    unsubscribe();
  };
}

export async function signIn(email: string, password: string): Promise<void> {
  const [auth, { signInWithEmailAndPassword }] = await Promise.all([loadFirebaseAuth(), import('firebase/auth')]);
  await signInWithEmailAndPassword(auth, email, password);
}

export async function signOutUser(): Promise<void> {
  const [auth, { signOut }] = await Promise.all([loadFirebaseAuth(), import('firebase/auth')]);
  await signOut(auth);
}

/** Headers for a write request. Throws AuthRequiredError when nobody is signed in. */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  if (DEMO_MODE) return { 'X-Demo-User': DEMO_USER_UID };
  if (!isFirebaseConfigured()) throw new AuthRequiredError('Firebase is not configured: set VITE_FIREBASE_* or VITE_DEMO_MODE=true.');
  const auth = await loadFirebaseAuth();
  await auth.authStateReady();
  if (!auth.currentUser) throw new AuthRequiredError();
  return { Authorization: `Bearer ${await auth.currentUser.getIdToken()}` };
}
