import type { RequestHandler } from 'express';
import { createApp, type AppDeps } from '../src/app.js';
import { createFirebaseAuth } from '../src/middleware/firebaseAuth.js';
import type { AuditEvent, AuditEventInput, AuditLog } from '../src/services/auditLog.js';
import type { ContentRepository, ContentView } from '../src/services/contentRepository.js';
import { createMemoryMediaQuota } from '../src/services/mediaRateLimiter.js';
import type { Principal, RbacService } from '../src/services/rbac.js';

export const CDN = 'https://cdn.example.test';
export const TOKENS = { member: 'member-token', moderator: 'moderator-token', ghost: 'ghost-token' } as const;

/** Fake Firebase: a fixed token → uid table; anything else is an invalid token. */
export const fakeAuthenticate: RequestHandler = createFirebaseAuth(async (token) => {
  const uid = { [TOKENS.member]: 'uid-member', [TOKENS.moderator]: 'uid-moderator', [TOKENS.ghost]: 'uid-ghost' }[token];
  if (!uid) throw new Error('bad token');
  return { uid };
});

const principals: Record<string, Principal> = {
  'uid-member': { userId: '00000000-0000-4000-8000-000000000001', firebaseUid: 'uid-member', permissions: new Set(['content:create', 'media:sign']) },
  'uid-moderator': {
    userId: '00000000-0000-4000-8000-000000000002',
    firebaseUid: 'uid-moderator',
    permissions: new Set(['content:create', 'media:sign', 'moderation:write', 'moderation:audit:read'])
  }
};
export const fakeRbac: RbacService = { resolvePrincipal: async (uid) => principals[uid] ?? null };

export function memoryRepository(): ContentRepository & { posts: ContentView[] } {
  const posts: ContentView[] = [];
  const now = new Date(0).toISOString();
  return {
    posts,
    async createPost(input) {
      const existing = posts.find((p) => p['authorUid'] === input.authorUid && p['clientRequestId'] === input.clientRequestId);
      if (existing) return { document: existing, created: false };
      const document: ContentView = { id: `p${posts.length + 1}`, ...input, createdAt: now, updatedAt: now };
      posts.push(document);
      return { document, created: true };
    },
    listPosts: async (limit) => posts.slice(0, limit),
    createReel: async (input) => ({ document: { id: 'r1', ...input, createdAt: now, updatedAt: now }, created: true }),
    listReels: async () => [],
    recordStreak: async (input) => ({ document: { id: 's1', ...input, createdAt: now, updatedAt: now }, created: true }),
    listLatestStreaks: async () => []
  };
}

export function memoryAuditLog(): AuditLog & { events: AuditEvent[] } {
  const events: AuditEvent[] = [];
  return {
    events,
    async append(input: AuditEventInput) {
      const event: AuditEvent = { id: `a${events.length + 1}`, requestId: null, ...input, actionTimestamp: new Date(0) };
      events.push(event);
      return event;
    },
    listForTarget: async (targetType, targetId, take) => events.filter((e) => e.targetType === targetType && e.targetId === targetId).slice(0, take)
  };
}

export function buildApp(overrides: Partial<AppDeps> = {}) {
  const repository = memoryRepository();
  const auditLog = memoryAuditLog();
  const signed: unknown[] = [];
  const deps: AppDeps = {
    authenticate: fakeAuthenticate,
    rbac: fakeRbac,
    contentRepository: repository,
    auditLog,
    mediaQuota: createMemoryMediaQuota({ limit: 3, windowMs: 60_000 }),
    mediaSigner: {
      signPut: async (request) => {
        signed.push(request);
        return `https://bucket.example.test/${request.key}?X-Amz-Signature=fake`;
      }
    },
    corsOrigins: ['http://localhost:5173'],
    cdnPublicBaseUrl: CDN,
    signedUrlTtlSeconds: 120,
    ...overrides
  };
  return { app: createApp(deps), repository, auditLog, signed };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
