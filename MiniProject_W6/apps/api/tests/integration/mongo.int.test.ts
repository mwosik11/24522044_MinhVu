import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RealtimeEvent } from '@s3t/contracts';
import { connectMongo } from '../../src/db/mongo.js';
import { startChangeStreams } from '../../src/realtime/changeStreams.js';
import { mongoWatchSources } from '../../src/realtime/mongoSources.js';
import { seed } from '../../src/scripts/seed.js';
import { mongoRepository as repo } from '../../src/services/mongoRepository.js';

const base = process.env['MONGODB_TEST_URI'];
/** A throwaway database on the given cluster, dropped afterwards. */
function scratchUri(value: string | undefined) {
  if (!value) return undefined;
  const url = new URL(value);
  url.pathname = `/pulse_it_${Date.now()}`;
  return url.toString();
}
const uri = scratchUri(base);

async function waitFor<T>(read: () => T | undefined, ms = 15_000): Promise<T> {
  const end = Date.now() + ms;
  for (;;) {
    const value = read();
    if (value !== undefined) return value;
    if (Date.now() > end) throw new Error('timed out waiting for a change event');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe.skipIf(!uri)('MongoDB replica set: transactions, idempotency, Change Streams', () => {
  const events: RealtimeEvent[] = [];
  let streams: ReturnType<typeof startChangeStreams>;

  beforeAll(async () => {
    await connectMongo(uri!);
    await seed();
    await seed(); // idempotent
    streams = startChangeStreams({ sources: mongoWatchSources(), publish: async (event) => void events.push(event) });
    await new Promise((resolve) => setTimeout(resolve, 500));
  });
  afterAll(async () => {
    await streams?.close();
    await mongoose.connection.db?.dropDatabase();
    await mongoose.disconnect();
  });

  it('seeds the league and serves the tracker', async () => {
    const tracker = await repo.getTracker();
    expect(tracker).toMatchObject({ teamId: 'man-dan-fc', losingStreak: 4, position: 9, relegationZoneSize: 3 });
    expect(tracker.table).toHaveLength(10);
    expect(tracker.secondFromBottom.position).toBe(9);
  });

  it('20 concurrent signatures from one user count once; 10 different users count 10 (atomic $inc in a transaction)', async () => {
    const petitionId = 'riverside-playground-repair';
    const same = await Promise.allSettled(Array.from({ length: 20 }, () => repo.signPetition(petitionId, 'uid-same')));
    const fulfilled = same.filter((r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof repo.signPetition>>> => r.status === 'fulfilled');
    expect(fulfilled.filter((r) => !r.value.alreadySigned)).toHaveLength(1);
    await Promise.all(Array.from({ length: 10 }, (_, i) => repo.signPetition(petitionId, `uid-${i}`)));
    const dossier = await repo.getDossier('riverside-playground-safety');
    expect(dossier?.petition?.signatures).toBe(11);
    await waitFor(() => events.find((e) => e.collection === 'petitions' && e.document?.['signatures'] === 11));
  });

  it('records a match once, updates both teams and extends the losing streak', async () => {
    const input = { matchId: `m-${randomUUID()}`, opponentId: 'riverside-rovers', goalsFor: 0, goalsAgainst: 2, playedAt: '2026-12-20T15:00:00Z' };
    const first = await repo.recordMatch(input, 'uid-admin');
    expect(first.created).toBe(true);
    expect(first.value.losingStreak).toBe(5);
    expect(first.value.lastMatch).toMatchObject({ opponentName: 'Riverside Rovers', goalsFor: 0, goalsAgainst: 2 });
    const replay = await repo.recordMatch(input, 'uid-admin');
    expect(replay.created).toBe(false);
    const row = first.value.table.find((team) => team.teamId === 'man-dan-fc');
    expect(row).toMatchObject({ played: 17, lost: 10, goalsAgainst: 29 });
    await waitFor(() => events.find((e) => e.collection === 'streaks' && e.document?.['matchId'] === input.matchId));

    const win = await repo.recordMatch({ ...input, matchId: `m-${randomUUID()}`, goalsFor: 3, goalsAgainst: 1 }, 'uid-admin');
    expect(win.value.losingStreak).toBe(0);
  });

  it('rolls back the whole match when the opponent does not exist', async () => {
    const before = await repo.getTracker();
    await expect(repo.recordMatch({ matchId: `m-${randomUUID()}`, opponentId: 'ghost-fc', goalsFor: 0, goalsAgainst: 1, playedAt: '2026-12-21T15:00:00Z' }, 'uid-admin')).rejects.toThrow(/Unknown team/);
    const after = await repo.getTracker();
    expect(after.table).toEqual(before.table);
    expect(after.losingStreak).toBe(before.losingStreak);
  });

  it('deduplicates concurrent post retries and pipes the insert through the Change Stream', async () => {
    const input = { authorUid: 'uid-fan', authorName: 'Fan', body: `Matchday ${randomUUID()}`, mediaUrl: null, clientRequestId: randomUUID() };
    const results = await Promise.all(Array.from({ length: 5 }, () => repo.createPost(input)));
    expect(results.filter((r) => r.created)).toHaveLength(1);
    const id = results[0]!.value.id;
    const event = await waitFor(() => events.find((e) => e.collection === 'posts' && e.id === id));
    expect(event.document).toMatchObject({ body: input.body });
  });

  it('adds evidence atomically and idempotently', async () => {
    const input = { kind: 'image' as const, title: 'Fence photo', sourceUrl: 'https://cdn.test/f.jpg', clientRequestId: randomUUID() };
    const [a, b] = await Promise.all([repo.addEvidence('riverside-playground-safety', input, 'uid-fan'), repo.addEvidence('riverside-playground-safety', input, 'uid-fan')]);
    expect([a.created, b.created].filter(Boolean)).toHaveLength(1);
    const dossier = await repo.getDossier('riverside-playground-safety');
    expect(dossier?.evidence.filter((e) => e.clientRequestId === input.clientRequestId)).toHaveLength(1);
    await expect(repo.addEvidence('no-such-dossier', input, 'uid-fan')).rejects.toThrow(/not found/);
  });
});
