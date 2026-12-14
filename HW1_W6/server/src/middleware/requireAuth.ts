import type { RequestHandler } from 'express';
import { HttpError } from '../lib/httpError.js';

export interface AuthUser {
  uid: string;
  name: string | null;
  email: string | null;
  picture: string | null;
}

/** Resolves a raw ID token to a user, or throws if it is invalid/expired/revoked. */
export type TokenVerifier = (idToken: string) => Promise<AuthUser>;

const BEARER = /^Bearer ([A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_.+/=]+)$/;

/** Rejects every request without a valid Firebase Bearer ID token with HTTP 401. */
export function requireAuth(verifyToken: TokenVerifier): RequestHandler {
  return async (req, _res, next) => {
    const match = BEARER.exec(req.get('authorization') ?? '');
    if (!match?.[1]) throw new HttpError(401, 'Missing or malformed Bearer token');

    try {
      req.user = await verifyToken(match[1]);
    } catch {
      // Never echo the verifier's reason (expired, wrong project…) to the client
      throw new HttpError(401, 'Invalid or expired token');
    }
    next();
  };
}

/** Display name for posts: token name, else the part of the email before @. */
export function displayNameOf(user: AuthUser): string {
  const fromEmail = user.email?.split('@')[0];
  return (user.name ?? fromEmail ?? 'anonymous').slice(0, 120);
}