import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { loadDatabaseUrl } from '../config/env.js';
import { createPrismaClient, type Db } from '../db/prisma.js';
import { PRIVILEGED_ROLES, ROLES } from './rbacCatalogue.js';

const Args = z.object({
  firebaseUid: z.string().trim().min(1).max(128),
  email: z.email(),
  displayName: z.string().trim().min(1).max(80),
  role: z.enum(Object.keys(ROLES) as [string, ...string[]]).default('member'),
  allowPrivileged: z.boolean()
});
export type ProvisionArgs = z.infer<typeof Args>;

export function parseProvisionArgs(argv: string[]): ProvisionArgs {
  const allowPrivileged = argv.includes('--allow-privileged');
  const [firebaseUid, email, displayName, role] = argv.filter((value) => !value.startsWith('--'));
  const parsed = Args.safeParse({ firebaseUid, email, displayName, role, allowPrivileged });
  if (!parsed.success) {
    throw new Error(
      'Usage: npm run user:provision -- <firebase_uid> <email> <display_name> [member|analyst|moderator|admin] [--allow-privileged]\n' +
        parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n')
    );
  }
  if (PRIVILEGED_ROLES.has(parsed.data.role) && !parsed.data.allowPrivileged) {
    throw new Error(`Role "${parsed.data.role}" is privileged: re-run with --allow-privileged after verifying the identity.`);
  }
  return parsed.data;
}

/** Explicit operator workflow: creates/updates the user and adds one role inside one PostgreSQL transaction. */
export async function provisionUser(db: Db, args: ProvisionArgs): Promise<{ userId: string }> {
  return db.$transaction(async (tx) => {
    const role = await tx.role.findUnique({ where: { name: args.role } });
    if (!role) throw new Error(`Unknown role ${args.role}. Run npm run db:seed first.`);
    const user = await tx.user.upsert({
      where: { firebaseUid: args.firebaseUid },
      update: { email: args.email, displayName: args.displayName, isActive: true },
      create: { firebaseUid: args.firebaseUid, email: args.email, displayName: args.displayName }
    });
    await tx.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      update: {},
      create: { userId: user.id, roleId: role.id }
    });
    return { userId: user.id };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let db: Db | undefined;
  Promise.resolve()
    .then(async () => {
      const args = parseProvisionArgs(process.argv.slice(2));
      db = createPrismaClient(loadDatabaseUrl());
      await provisionUser(db, args);
      console.warn(`Provisioned ${args.email} with role ${args.role}.`);
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => db?.$disconnect());
}
