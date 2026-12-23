import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeMongo, connectMongo } from '../../src/db/mongo.js';
import { Post } from '../../src/mongo/models/Post.js';
import { startChangeStreamBridge, type BridgeHandle } from '../../src/realtime/changeStreamBridge.js';
import { mongoWatchSources } from '../../src/realtime/mongoSources.js';
import type { RealtimeEvent } from '../../src/realtime/publisher.js';
import { ensureContentIndexes, mongoContentRepository as repo } from '../../src/services/contentRepository.js';

const uri = process.env['MONGODB_URI'];

async function waitFor<T>(read: () => T | undefined, timeoutMs = 15_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value !== undefined) return value;
    if (Date.now() > deadline) throw new Error('timed out waiting for change event');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

describe.skipIf(!uri)('MongoDB replica set: content + Change Streams', () => {
  let bridge: BridgeHandle;
  const events: RealtimeEvent[] = [];

  beforeAll(async () => {
    const mongoose = await connectMongo(uri!);
    await ensureContentIndexes();
    bridge = startChangeStreamBridge({ sources: mongoWatchSources(mongoose.connection), publish: async (e) => void events.push(e) });
    await new Promise((resolve) => setTimeout(resolve, 500)); // let the streams open
  });
  afterAll(async () => {
    await bridge?.close();
    await closeMongo();
  });

  it('deduplicates concurrent retries of one clientRequestId into a single document', async () => {
    const input = { authorUid: `u-${randomUUID()}`, username: 'minh', caption: 'race', mediaUrl: 'https://cdn.test/a.jpg', clientRequestId: randomUUID() };
    const results = await Promise.all(Array.from({ length: 5 }, () => repo.createPost(input)));
    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.document.id)).size).toBe(1);
    expect(await Post.countDocuments({ authorUid: input.authorUid })).toBe(1);
  });

  it('pipes an insert with its fullDocument to the publisher', async () => {
    const caption = `live ${randomUUID()}`;
    const { document } = await repo.createPost({ authorUid: 'u-live', username: 'minh', caption, mediaUrl: 'https://cdn.test/b.jpg', clientRequestId: randomUUID() });
    const event = await waitFor(() => events.find((e) => e.collection === 'posts' && e.id === document.id));
    expect(event.operation).toBe('insert');
    expect(event.document).toMatchObject({ id: document.id, caption });
  });

  it('streams updates with the looked-up full document (atomic $inc on reels)', async () => {
    const { document } = await repo.createReel({ authorUid: 'u-reel', title: 'clip', videoUrl: 'https://cdn.test/v.mp4', fps: 60, verticalRecoilDeg: 1.5, clientRequestId: randomUUID() });
    const { Reel } = await import('../../src/mongo/models/Reel.js');
    await Reel.updateOne({ _id: document.id }, { $inc: { endorsements: 1 } });
    const event = await waitFor(() => events.find((e) => e.collection === 'reels' && e.id === document.id && e.operation === 'update'));
    expect(event.document).toMatchObject({ endorsements: 1 });
  });

  it('records one streak per match and returns the latest snapshot per team', async () => {
    const teamId = `team-${randomUUID()}`;
    const base = { recordedByUid: 'u-analyst', teamId, teamName: 'Man Dan FC', leaguePosition: 18, points: 10 };
    expect((await repo.recordStreak({ ...base, consecutiveLosses: 4, sourceMatchId: `${teamId}-m1` })).created).toBe(true);
    expect((await repo.recordStreak({ ...base, consecutiveLosses: 4, sourceMatchId: `${teamId}-m1` })).created).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await repo.recordStreak({ ...base, consecutiveLosses: 5, sourceMatchId: `${teamId}-m2` });
    const latest = (await repo.listLatestStreaks()).filter((s) => s['teamId'] === teamId);
    expect(latest).toHaveLength(1);
    expect(latest[0]).toMatchObject({ consecutiveLosses: 5 });
    await waitFor(() => events.find((e) => e.collection === 'streaks' && e.document?.['sourceMatchId'] === `${teamId}-m2`));
  });
});
