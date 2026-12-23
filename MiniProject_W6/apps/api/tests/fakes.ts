import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Dossier, Evidence, Post, Reel, Tracker } from '@s3t/contracts';
import { createApp, type AppDeps } from '../src/app.js';
import { createRequireAdmin, createRequireAuth } from '../src/middleware/auth.js';
import { NotFoundError, type PulseRepository } from '../src/services/repository.js';
import { buildTracker, type TeamRecord } from '../src/services/tracker.js';

export const CDN = 'https://cdn.pulse.test';
export const TOKENS = { fan: 'fan-token', admin: 'admin-token' } as const;
export const authHeader = (token: string) => ({ Authorization: `Bearer ${token}` });

export const fakeAuth: RequestHandler = createRequireAuth(async (token) => {
  if (token === TOKENS.fan) return { uid: 'uid-fan', name: 'Fan' };
  if (token === TOKENS.admin) return { uid: 'uid-admin', name: 'Admin' };
  throw new Error('invalid');
});

const team = (teamId: string, name: string, points: number): TeamRecord => ({ teamId, name, played: 10, won: Math.floor(points / 3), drawn: points % 3, lost: 10 - Math.floor(points / 3) - (points % 3), goalsFor: 10, goalsAgainst: 10, points });
export const LEAGUE: TeamRecord[] = [team('alpha', 'Alpha', 25), team('beta', 'Beta', 18), team('man-dan-fc', 'Man Dan FC', 8), team('gamma', 'Gamma', 7), team('delta', 'Delta', 4)];

export function memoryRepository() {
  const posts: Post[] = [];
  const reels: Reel[] = [];
  const signers = new Set<string>();
  let signatures = 0;
  const dossier: Dossier = {
    id: 'riverside-playground-safety', title: 'Playground', summary: 'Fence', status: 'open', evidenceCount: 0, createdAt: new Date(0).toISOString(),
    petition: { id: 'riverside-playground-repair', dossierId: 'riverside-playground-safety', title: 'Repair', goal: 500, signatures: 0, createdAt: new Date(0).toISOString() },
    evidence: []
  };
  const matches = new Set<string>();
  const now = () => new Date(0).toISOString();
  const repo: PulseRepository & { posts: Post[]; dossier: Dossier } = {
    posts,
    dossier,
    ping: async () => true,
    listPosts: async (limit) => posts.slice(0, limit),
    async createPost(input) {
      const existing = posts.find((p) => p.authorUid === input.authorUid && p.clientRequestId === input.clientRequestId);
      if (existing) return { value: existing, created: false };
      const post: Post = { id: `p${posts.length + 1}`, ...input, createdAt: now() };
      posts.unshift(post);
      return { value: post, created: true };
    },
    listReels: async () => reels,
    async createReel(input) {
      const reel: Reel = { id: `r${reels.length + 1}`, endorsements: 0, createdAt: now(), ...input };
      reels.push(reel);
      return { value: reel, created: true };
    },
    getTracker: async (): Promise<Tracker> => buildTracker(LEAGUE, { latest: { losingStreak: 3, position: 3, createdAt: new Date(0) }, previous: null }, null),
    async recordMatch(input) {
      const isNew = !matches.has(input.matchId);
      matches.add(input.matchId);
      return { value: await repo.getTracker(), created: isNew };
    },
    listDossiers: async () => [{ ...dossier, evidence: undefined } as never],
    getDossier: async (id) => (id === dossier.id ? dossier : null),
    async addEvidence(id, input, uid) {
      if (id !== dossier.id) throw new NotFoundError('Dossier not found');
      const existing = dossier.evidence.find((e) => e.clientRequestId === input.clientRequestId);
      if (existing) return { value: existing, created: false };
      const evidence: Evidence = { id: randomUUID().slice(0, 8), ...input, verified: false, addedByUid: uid, createdAt: now() };
      dossier.evidence.push(evidence);
      return { value: evidence, created: true };
    },
    async signPetition(petitionId, uid) {
      if (petitionId !== 'riverside-playground-repair') throw new NotFoundError('Petition not found');
      const alreadySigned = signers.has(uid);
      if (!alreadySigned) {
        signers.add(uid);
        signatures += 1;
      }
      return { petitionId, signatures, alreadySigned };
    }
  };
  return repo;
}

export function buildApp(overrides: Partial<AppDeps> = {}) {
  const repository = memoryRepository();
  const signed: unknown[] = [];
  const deps: AppDeps = {
    repository,
    requireAuth: fakeAuth,
    requireAdmin: createRequireAdmin(new Set(['uid-admin'])),
    storage: {
      signer: { signPut: async (request) => { signed.push(request); return `https://bucket.r2.test/${request.key}?X-Amz-Signature=x`; } },
      cdnPublicBaseUrl: CDN,
      ttlSeconds: 120
    },
    corsOrigins: ['http://localhost:5173'],
    realtime: 'log-only',
    ...overrides
  };
  return { app: createApp(deps), repository, signed };
}
