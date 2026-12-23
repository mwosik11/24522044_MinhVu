import type { Principal } from '../services/rbac.js';

declare global {
  namespace Express {
    interface Request {
      /** Set by the Firebase middleware after the ID token was verified. */
      auth?: { uid: string; email?: string };
      /** Set by requirePermission after PostgreSQL resolved the user and permissions. */
      principal?: Principal;
      requestId?: string;
    }
  }
}
export {};
