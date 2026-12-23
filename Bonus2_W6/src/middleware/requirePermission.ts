import type { RequestHandler } from 'express';
import { hasPermission, type RbacService } from '../services/rbac.js';

/** Resolves the verified Firebase UID against PostgreSQL RBAC; default deny. */
export function createRequirePermission(rbac: RbacService) {
  return (permission: string): RequestHandler => async (req, res, next) => {
    if (!req.auth?.uid) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const principal = await rbac.resolvePrincipal(req.auth.uid);
    if (!principal) {
      res.status(403).json({ error: 'User is not provisioned or is inactive', requiredPermission: permission });
      return;
    }
    if (!hasPermission(principal.permissions, permission)) {
      res.status(403).json({ error: 'Forbidden', requiredPermission: permission });
      return;
    }
    req.principal = principal;
    next();
  };
}

export type RequirePermission = ReturnType<typeof createRequirePermission>;
