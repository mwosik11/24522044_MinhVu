import type { RequestHandler } from 'express';

export interface Identity { uid: string; name: string }
export type TokenVerifier = (idToken: string) => Promise<Identity>;

declare module 'express-serve-static-core' {
  interface Request {
    identity?: Identity;
    requestId?: string;
  }
}

const BEARER = /^Bearer ([A-Za-z0-9_\-.]+)$/i;

/** Firebase v10+ Bearer guard: every mutating route answers 401 without a valid ID token. */
export function createRequireAuth(verify: TokenVerifier): RequestHandler {
  return async (req, res, next) => {
    const token = BEARER.exec(req.header('authorization') ?? '')?.[1];
    if (!token) {
      res.status(401).set('WWW-Authenticate', 'Bearer').json({ error: 'Sign in required', requestId: req.requestId });
      return;
    }
    try {
      req.identity = await verify(token);
    } catch {
      res.status(401).set('WWW-Authenticate', 'Bearer error="invalid_token"').json({ error: 'Invalid or expired Firebase ID token', requestId: req.requestId });
      return;
    }
    next();
  };
}

/** Admins are listed by Firebase UID in ADMIN_UIDS (server-side), never by a client claim in the body. */
export function createRequireAdmin(adminUids: ReadonlySet<string>): RequestHandler {
  return (req, res, next) => {
    if (!req.identity || !adminUids.has(req.identity.uid)) {
      res.status(403).json({ error: 'Admin only', requestId: req.requestId });
      return;
    }
    next();
  };
}

/** Production verifier: ID-token verification only needs the project id (Google's public certificates). */
export async function createFirebaseVerifier(projectId: string): Promise<TokenVerifier> {
  const { getApps, initializeApp } = await import('firebase-admin/app');
  const { getAuth } = await import('firebase-admin/auth');
  const auth = getAuth(getApps()[0] ?? initializeApp({ projectId }));
  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken);
    const name = typeof decoded['name'] === 'string' && decoded['name'] ? decoded['name'] : (decoded.email?.split('@')[0] ?? 'Fan');
    return { uid: decoded.uid, name: name.slice(0, 80) };
  };
}
