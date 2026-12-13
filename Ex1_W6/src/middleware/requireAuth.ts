import type { Request, RequestHandler } from 'express'
import { HttpError } from '../lib/httpError.js'
import type { AuthUser, TokenVerifier } from '../types/domain.js'

/** Rejects the request with 401 unless it carries a valid Firebase ID token. */
export function requireAuth(verifyToken: TokenVerifier): RequestHandler {
  return async (req, _res, next) => {
    const [scheme, token] = (req.get('authorization') ?? '').split(' ')
    if (scheme !== 'Bearer' || !token) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Missing Bearer token')
    }

    try {
      req.user = await verifyToken(token)
    } catch {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Invalid or expired token')
    }
    next()
  }
}

/** Reads the verified user inside a route that is protected by requireAuth. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw new HttpError(401, 'UNAUTHENTICATED', 'Authentication required')
  return req.user
}