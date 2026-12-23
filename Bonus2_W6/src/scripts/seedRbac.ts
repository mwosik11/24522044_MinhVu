import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { loadDatabaseUrl } from '../config/env.js';
import { createPrismaClient, type Db } from '../db/prisma.js';
import { PERMISSIONS, ROLES } from './rbacCatalogue.js';

/** Idempotent: creates the permission catalogue and roles. It never creates users or role assignments. */
export async function seedRbac(db: Db): Promise<void> {
  await db.$transaction(async (tx) => {
    for (const [key, description] of Object.entries(PERMISSIONS)) {
      await tx.permission.upsert({ where: { key }, update: { description }, create: { key, description } });
    }
    for (const [name, definition] of Object.entries(ROLES)) {
      const role = await tx.role.upsert({
        where: { name },
        update: { description: definition.description },
        create: { name, description: definition.description }
      });
      for (const key of definition.permissions) {
        const permission = await tx.permission.findUniqueOrThrow({ where: { key } });
        await tx.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
          update: {},
          create: { roleId: role.id, permissionId: permission.id }
        });
      }
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = createPrismaClient(loadDatabaseUrl());
  seedRbac(db)
    .then(() => console.warn('RBAC catalogue seeded. Provision users separately with npm run user:provision.'))
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
