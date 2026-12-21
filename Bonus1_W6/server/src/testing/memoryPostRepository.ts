import type { PostRecord } from '../../../shared/postContract';
import type { NewPostRecord, PostRepository } from '../services/postService';

/**
 * In-memory repository that mimics MongoDB's unique index: a second insert with the same
 * (authorUid, clientRequestId) throws an error carrying code 11000 (E11000 duplicate key).
 */
export class MemoryPostRepository implements PostRepository {
  private readonly records = new Map<string, PostRecord & { requestHash: string }>();
  createCalls = 0;

  async findByRequest(authorUid: string, clientRequestId: string) {
    return this.records.get(`${authorUid}:${clientRequestId}`) ?? null;
  }

  async create(input: NewPostRecord): Promise<PostRecord> {
    this.createCalls += 1;
    const key = `${input.authorUid}:${input.clientRequestId}`;
    if (this.records.has(key)) throw Object.assign(new Error('duplicate key'), { code: 11000 });
    const stored = {
      _id: `post-${this.createCalls}`,
      authorUid: input.authorUid,
      clientRequestId: input.clientRequestId,
      caption: input.caption,
      mediaUrl: input.mediaUrl,
      createdAt: new Date().toISOString(),
      requestHash: input.requestHash,
    };
    this.records.set(key, stored);
    const { requestHash: _requestHash, ...post } = stored;
    return post;
  }

  async findLatest(limit: number): Promise<PostRecord[]> {
    // Same contract as the Mongo query: newest first, bounded by limit.
    return [...this.records.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit)
      .map(({ requestHash: _requestHash, ...post }) => post);
  }
}
