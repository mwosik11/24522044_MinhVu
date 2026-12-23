import { randomUUID } from 'node:crypto';
import type { Db } from '../db/prisma.js';

export interface AuditEventInput {
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  requestId?: string;
}

export interface AuditEvent {
  id: string;
  actorId: string;
  action: string;
  targetType: string;
  targetId: string;
  details: unknown;
  requestId: string | null;
  actionTimestamp: Date;
}

/** Append-only: there is deliberately no update or delete method. */
export interface AuditLog {
  append(input: AuditEventInput): Promise<AuditEvent>;
  listForTarget(targetType: string, targetId: string, take: number): Promise<AuditEvent[]>;
}

export function createAuditLog(db: Db): AuditLog {
  return {
    async append(input) {
      // Parameterized INSERT: every ${value} becomes a bind parameter ($1, $2, ...), never string concatenation.
      const rows = await db.$queryRaw<AuditEvent[]>`
        INSERT INTO "moderation_audit_logs" ("id", "actor_id", "action", "target_type", "target_id", "details", "request_id")
        VALUES (${randomUUID()}::uuid, ${input.actorId}::uuid, ${input.action}, ${input.targetType}, ${input.targetId},
                ${JSON.stringify(input.details)}::jsonb, ${input.requestId ?? null})
        RETURNING "id", "actor_id" AS "actorId", "action", "target_type" AS "targetType", "target_id" AS "targetId",
                  "details", "request_id" AS "requestId", "action_timestamp" AS "actionTimestamp"`;
      const event = rows[0];
      if (!event) throw new Error('Audit INSERT returned no row');
      return event;
    },
    listForTarget(targetType, targetId, take) {
      // Served by the composite index (target_id, action_timestamp DESC).
      return db.moderationAuditLog.findMany({
        where: { targetId, targetType },
        orderBy: { actionTimestamp: 'desc' },
        take: Math.min(Math.max(take, 1), 100)
      });
    }
  };
}
