import { describe, expect, it } from 'vitest';
import { supportsChangeStreams } from '../src/db/mongo.js';
import { Post } from '../src/mongo/models/Post.js';
import { Reel } from '../src/mongo/models/Reel.js';
import { StreakSnapshot } from '../src/mongo/models/StreakSnapshot.js';
import { isDuplicateKeyError, toView } from '../src/services/contentRepository.js';

const indexes = (model: { schema: { indexes(): Array<[Record<string, unknown>, Record<string, unknown>]> } }) =>
  model.schema.indexes().map(([fields, options]) => ({ fields, unique: Boolean(options['unique']) }));

describe('MongoDB content models', () => {
  it('use the slide collection names', () => {
    expect([Post.collection.collectionName, Reel.collection.collectionName, StreakSnapshot.collection.collectionName]).toEqual(['posts', 'reels', 'streaks']);
  });
  it('index createdAt on every collection', () => {
    for (const model of [Post, Reel, StreakSnapshot]) expect(indexes(model)).toContainEqual({ fields: { createdAt: -1 }, unique: false });
  });
  it('deduplicate retries with a unique (authorUid, clientRequestId) index on posts and reels', () => {
    for (const model of [Post, Reel]) expect(indexes(model)).toContainEqual({ fields: { authorUid: 1, clientRequestId: 1 }, unique: true });
    expect(indexes(StreakSnapshot)).toContainEqual({ fields: { sourceMatchId: 1 }, unique: true });
  });
  it('validate required fields and numeric bounds before reaching MongoDB', async () => {
    const reel = new Reel({ authorUid: 'u', title: 'x', videoUrl: 'https://cdn/x.mp4', fps: 500, verticalRecoilDeg: 0, clientRequestId: 'c' });
    await expect(reel.validate()).rejects.toThrow(/fps/);
    await expect(new Post({}).validate()).rejects.toThrow(/clientRequestId/);
  });
});

describe('repository helpers', () => {
  it('recognises duplicate-key errors', () => {
    expect(isDuplicateKeyError({ code: 11000 })).toBe(true);
    expect(isDuplicateKeyError(new Error('x'))).toBe(false);
  });
  it('turns _id into id and dates into ISO strings', () => {
    expect(toView({ _id: 'abc', createdAt: new Date('2026-01-01T00:00:00Z'), caption: 'c' })).toEqual({ id: 'abc', createdAt: '2026-01-01T00:00:00.000Z', caption: 'c' });
  });
  it('accepts replica sets and mongos, rejects standalone servers', () => {
    expect(supportsChangeStreams({ setName: 'rs0' })).toBe(true);
    expect(supportsChangeStreams({ msg: 'isdbgrid' })).toBe(true);
    expect(supportsChangeStreams({ isWritablePrimary: true })).toBe(false);
  });
});
