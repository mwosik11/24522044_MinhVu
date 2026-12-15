import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import type { TokenVerifier } from '../middleware/requireAuth.js';

/**
 * Verifying Firebase ID tokens only needs the project id: firebase-admin
 * downloads Google's public signing keys, so no service-account secret is required.
 *
 * checkRevoked is deliberately OFF: revocation checks call getUser(), which needs
 * service-account credentials this server does not hold. Signature, audience,
 * issuer and expiry (1 h) are still verified on every request.
 */
export function createFirebaseTokenVerifier(projectId: string): TokenVerifier {
  const app = getApps()[0] ?? initializeApp({ projectId });
  const auth = getAuth(app);

  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken);
    return {
      uid: decoded.uid,
      name: typeof decoded.name === 'string' ? decoded.name : null,
      email: decoded.email ?? null,
      picture: decoded.picture ?? null,
    };
  };
}