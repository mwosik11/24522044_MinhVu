import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { clientEnv } from './env';

/** Firebase modular SDK (tree-shakeable). null when the web config is not provided. */
export const firebaseAuth: Auth | null = clientEnv.firebase ? getAuth(initializeApp(clientEnv.firebase)) : null;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });