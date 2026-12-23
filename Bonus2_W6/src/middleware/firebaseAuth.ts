import type { RequestHandler } from 'express';

export interface VerifiedIdentity { uid: string; email?: string }
export type IdTokenVerifier = (idToken: string) => Promise<VerifiedIdentity>;

const BEARER = /^Bearer ([A-Za-z0-9_\-.]+)$/i;

/** Rejects every request that does not carry a valid Firebase ID token. Never trusts a client-sent UID. */
export function createFirebaseAuth(verify: IdTokenVerifier): RequestHandler {
  return async (req, res, next) => {
    const match = BEARER.exec(req.header('authorization') ?? '');
    if (!match?.[1]) {
      res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Missing Firebase Bearer token' });
      return;
    }
    let identity: VerifiedIdentity;
    try {
      identity = await verify(match[1]);
    } catch {
      res.status(401).set('WWW-Authenticate', 'Bearer error="invalid_token"').json({ error: 'Invalid or expired Firebase ID token' });
      return;
    }
    req.auth = identity;
    next();
  };
}

/** Production verifier. ID-token verification only needs the project id (Google's public certificates). */
export async function createFirebaseVerifier(projectId: string): Promise<IdTokenVerifier> {
  const { getApps, initializeApp } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  const app = getApps()[0] ?? initializeApp({ projectId });
  const auth = getAuth(app);
  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken);
    return { uid: decoded.uid, ...(decoded.email ? { email: decoded.email } : {}) };
  };
}
