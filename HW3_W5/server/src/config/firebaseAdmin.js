import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// Verifying ID tokens only needs the project ID (Google's public signing keys are fetched automatically),
// so no service-account private key has to be stored on the server.
export function createTokenVerifier(projectId) {
  const app = getApps()[0] ?? initializeApp({ projectId });
  const auth = getAuth(app);
  return (idToken) => auth.verifyIdToken(idToken);
}