import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient, type Db } from '../../src/db/prisma.js';
import { provisionUser } from '../../src/scripts/provisionUser.js';
import { seedRbac } from '../../src/scripts/seedRbac.js';
import { createAuditLog } from '../../src/services/auditLog.js';
import { createRbacService } from '../../src/services/rbac.js';

// Requires `npm run db:deploy` against this database first (CI does it).
const url = process.env['DATABASE_URL'];

describe.skipIf(!url)('PostgreSQL: normalized RBAC + append-only audit ledger', () => {
  let db: Db;
  const uid = `int-${randomUUID()}`;
  let memberId: string;

  beforeAll(async () => {
    db = createPrismaClient(url!);
    await seedRbac(db);
    await seedRbac(db); // idempotent
    ({ userId: memberId } = await provisionUser(db, { firebaseUid: uid, email: `${uid}@test.local`, displayName: 'Int', role: 'member', allowPrivileged: false }));
  });
  afterAll(async () => db?.$disconnect());

  it('resolves permissions through users → user_roles → roles → role_permissions → permissions', async () => {
    const principal = await createRbacService(db).resolvePrincipal(uid);
    expect(principal?.userId).toBe(memberId);
    expect([...principal!.permissions].sort()).toEqual(['content:create', 'media:sign']);
    expect(await createRbacService(db).resolvePrincipal('nobody')).toBeNull();
  });

  it('denies deactivated users', async () => {
    const otherUid = `int-${randomUUID()}`;
    await provisionUser(db, { firebaseUid: otherUid, email: `${otherUid}@test.local`, displayName: 'Off', role: 'member', allowPrivileged: false });
    await db.user.update({ where: { firebaseUid: otherUid }, data: { isActive: false } });
    expect(await createRbacService(db).resolvePrincipal(otherUid)).toBeNull();
  });

  it('foreign keys block orphan assignments and the composite key blocks duplicates', async () => {
    const role = await db.role.findUniqueOrThrow({ where: { name: 'member' } });
    await expect(db.userRole.create({ data: { userId: randomUUID(), roleId: role.id } })).rejects.toThrow();
    await expect(db.userRole.create({ data: { userId: memberId, roleId: role.id } })).rejects.toThrow();
    await expect(db.role.delete({ where: { id: role.id } })).rejects.toThrow(); // ON DELETE RESTRICT
  });

  it('appends audit events with a parameterized INSERT (SQL text in values stays data)', async () => {
    const audit = createAuditLog(db);
    const targetId = `post-${randomUUID()}`;
    const hostile = "x'); DROP TABLE users; --";
    const first = await audit.append({ actorId: memberId, action: 'hide', targetType: 'post', targetId, details: { reason: hostile }, requestId: 'r1' });
    await audit.append({ actorId: memberId, action: 'restore', targetType: 'post', targetId, details: {} });
    expect(first).toMatchObject({ actorId: memberId, targetId, details: { reason: hostile }, requestId: 'r1' });
    expect(first.actionTimestamp).toBeInstanceOf(Date);
    const trail = await audit.listForTarget('post', targetId, 10);
    expect(trail.map((e) => e.action)).toEqual(['restore', 'hide']);
    expect(await db.user.count()).toBeGreaterThan(0);
  });

  it('rejects UPDATE, DELETE and TRUNCATE on the ledger at the database layer', async () => {
    const event = await createAuditLog(db).append({ actorId: memberId, action: 'warn', targetType: 'user', targetId: 'u1', details: {} });
    await expect(db.$executeRaw`UPDATE "moderation_audit_logs" SET "action" = 'forged' WHERE "id" = ${event.id}::uuid`).rejects.toThrow(/append-only: UPDATE/);
    await expect(db.$executeRaw`DELETE FROM "moderation_audit_logs" WHERE "id" = ${event.id}::uuid`).rejects.toThrow(/append-only: DELETE/);
    await expect(db.$executeRawUnsafe('TRUNCATE "moderation_audit_logs"')).rejects.toThrow(/append-only: TRUNCATE/);
    await expect(db.moderationAuditLog.update({ where: { id: event.id }, data: { action: 'x' } })).rejects.toThrow();
  });

  it('has the composite index over (target_id, action_timestamp) and the planner uses it', async () => {
    const rows = await db.$queryRaw<Array<{ indexdef: string }>>`
      SELECT indexdef FROM pg_indexes WHERE tablename = 'moderation_audit_logs'`;
    expect(rows.map((r) => r.indexdef)).toContainEqual(expect.stringContaining('(target_id, action_timestamp DESC)'));
    const plan = await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL enable_seqscan = off');
      return tx.$queryRawUnsafe<Array<{ 'QUERY PLAN': string }>>(
        `EXPLAIN SELECT * FROM "moderation_audit_logs" WHERE "target_id" = 'p' ORDER BY "action_timestamp" DESC LIMIT 50`
      );
    });
    expect(plan.map((r) => r['QUERY PLAN']).join('\n')).toContain('moderation_audit_logs_target_id_action_timestamp_idx');
  });
});
