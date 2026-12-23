import type { Db } from '../db/prisma.js';

export const WILDCARD_PERMISSION = '*';

export interface Principal {
  userId: string;
  firebaseUid: string;
  permissions: ReadonlySet<string>;
}

export interface RbacService {
  /** null when the Firebase identity is not provisioned or is deactivated. */
  resolvePrincipal(firebaseUid: string): Promise<Principal | null>;
}

/** Exact-match permissions plus one explicit wildcard; prefixes never imply each other. */
export function hasPermission(permissions: ReadonlySet<string>, required: string): boolean {
  return permissions.has(required) || permissions.has(WILDCARD_PERMISSION);
}

export function createRbacService(db: Db): RbacService {
  return {
    async resolvePrincipal(firebaseUid) {
      const user = await db.user.findUnique({
        where: { firebaseUid },
        select: {
          id: true,
          isActive: true,
          userRoles: { select: { role: { select: { permissions: { select: { permission: { select: { key: true } } } } } } } }
        }
      });
      if (!user || !user.isActive) return null;
      const permissions = new Set(
        user.userRoles.flatMap((assignment) => assignment.role.permissions.map((link) => link.permission.key))
      );
      return { userId: user.id, firebaseUid, permissions };
    }
  };
}
