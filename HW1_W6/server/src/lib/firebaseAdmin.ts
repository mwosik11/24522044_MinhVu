import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { TokenVerifier } from '../middleware/requireAuth.js';

/**
 * Verifying Firebase ID tokens only needs the project id: firebase-admin
 * downloads Google's public signing keys, so no service-account secret is required.
 */
export function createFirebaseTokenVerifier(projectId: string): TokenVerifier {
  const app = getApps()[0] ?? initializeApp({ projectId });
  const auth = getAuth(app);

  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken, true);
    return {
      uid: decoded.uid,
      name: typeof decoded.name === 'string' ? decoded.name : null,
      email: decoded.email ?? null,
      picture: decoded.picture ?? null,
    };
  };
}