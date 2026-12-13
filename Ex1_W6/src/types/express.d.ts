import type { AuthUser } from './domain.js'

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth after the Firebase ID token is verified. */
      user?: AuthUser
    }
  }
}

export {}