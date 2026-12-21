import type { NextFunction, Request, Response } from 'express';
import { applicationDefault, cert, getApps, initializeApp, type Credential } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';

export interface AuthenticatedRequest extends Request {
  authUser?: { uid: string };
}

export type TokenVerifier = (idToken: string) => Promise<{ uid: string }>;

/**
 * Credentials, in order of preference (all server-side only, never VITE_*):
 *  1. FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY (same as Ex_W5/HW1_W6)
 *  2. FIREBASE_SERVICE_ACCOUNT_JSON (whole service-account JSON on one line)
 *  3. Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS / cloud runtime)
 */
function resolveCredential(): { credential: Credential; projectId?: string } {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIREBASE_SERVICE_ACCOUNT_JSON } = process.env;
  if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
    return {
      projectId: FIREBASE_PROJECT_ID,
      credential: cert({
        projectId: FIREBASE_PROJECT_ID,
        clientEmail: FIREBASE_CLIENT_EMAIL,
        // .env files store the PEM on one line with literal "\n"
        privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    };
  }
  if (FIREBASE_SERVICE_ACCOUNT_JSON) return { credential: cert(JSON.parse(FIREBASE_SERVICE_ACCOUNT_JSON)) };
  return { credential: applicationDefault(), ...(FIREBASE_PROJECT_ID ? { projectId: FIREBASE_PROJECT_ID } : {}) };
}

let firebaseAuth: Auth | null = null;
function getFirebaseAuth(): Auth {
  if (!firebaseAuth) {
    if (getApps().length === 0) initializeApp(resolveCredential());
    firebaseAuth = getAuth();
  }
  return firebaseAuth;
}

export const verifyFirebaseIdToken: TokenVerifier = async (idToken) => {
  const decoded = await getFirebaseAuth().verifyIdToken(idToken);
  return { uid: decoded.uid };
};

export function isDemoAuthEnabled(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEMO_AUTH === 'true';
}

/**
 * Demo auth is deliberately restricted to non-production environments; in production the
 * X-Demo-User header is ignored and only a verified Firebase ID token is accepted.
 */
export function createAuthMiddleware(verify: TokenVerifier = verifyFirebaseIdToken) {
  return async function authenticatePostMutation(req: Request, res: Response, next: NextFunction): Promise<void> {
    const request = req as AuthenticatedRequest;
    const authorization = req.header('authorization');

    // A real Bearer token always wins, even when demo auth is on.
    if (!authorization?.startsWith('Bearer ') && isDemoAuthEnabled()) {
      const suppliedDemoUser = req.header('x-demo-user')?.trim();
      request.authUser = { uid: suppliedDemoUser || process.env.DEMO_AUTHOR_UID || 'demo-user' };
      next();
      return;
    }

    if (!authorization?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'A valid Firebase Bearer ID token is required.' });
      return;
    }

    try {
      request.authUser = await verify(authorization.slice('Bearer '.length));
      next();
    } catch {
      res.status(401).json({ error: 'Unauthorized: Firebase ID token is invalid or expired.' });
    }
  };
}

export const authenticatePostMutation = createAuthMiddleware();
