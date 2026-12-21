import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PostModel } from '../models/Post';
import { mongoosePostRepository } from './mongoosePostRepository';
import { PostService } from './postService';

/**
 * Real-MongoDB proof that the unique index (not application code) is the final barrier.
 * Opt-in: runs only when MONGODB_TEST_URI is set, e.g.
 *   MONGODB_TEST_URI="mongodb://127.0.0.1:27017" npm run test:integration
 * A throwaway database is created and dropped, so a shared cluster is left untouched.
 */
const uri = process.env.MONGODB_TEST_URI;
const dbName = `bonus1_w6_it_${Date.now()}`;

describe.skipIf(!uri)('Mongoose unique index uniq_author_request (real MongoDB)', () => {
  beforeAll(async () => {
    await mongoose.connect(uri!, { dbName });
    await PostModel.init();
  });

  afterAll(async () => {
    await mongoose.connection.db?.dropDatabase();
    await mongoose.disconnect();
  });

  it('is built as a unique compound index on { authorUid, clientRequestId }', async () => {
    const indexes = await PostModel.collection.indexes();
    const unique = indexes.find((index) => index.name === 'uniq_author_request');
    expect(unique).toMatchObject({ key: { authorUid: 1, clientRequestId: 1 }, unique: true });
  });

  it('20 concurrent identical submissions store exactly one document', async () => {
    const service = new PostService(mongoosePostRepository);
    const input = { clientRequestId: randomUUID(), caption: 'Concurrent signature', mediaUrl: null };

    const results = await Promise.all(Array.from({ length: 20 }, () => service.create('it-user', input)));

    expect(new Set(results.map((r) => r.post._id)).size).toBe(1);
    expect(results.filter((r) => !r.replayed)).toHaveLength(1);
    expect(await PostModel.countDocuments({ clientRequestId: input.clientRequestId })).toBe(1);
  });

  it('a raw duplicate insert that bypasses the service is rejected with E11000', async () => {
    const doc = { authorUid: 'it-user', clientRequestId: randomUUID(), requestHash: 'x', caption: 'raw', mediaUrl: null };
    await PostModel.create(doc);
    await expect(PostModel.create(doc)).rejects.toMatchObject({ code: 11000 });
  });
});
