import { createHash } from 'node:crypto';
import type { CreatePostInput, PostRecord } from '../../../shared/postContract';

export interface NewPostRecord {
  authorUid: string;
  clientRequestId: string;
  caption: string;
  mediaUrl: string | null;
  requestHash: string;
}

export interface PostRepository {
  findByRequest(authorUid: string, clientRequestId: string): Promise<(PostRecord & { requestHash: string }) | null>;
  create(input: NewPostRecord): Promise<PostRecord>;
  findLatest(limit: number): Promise<PostRecord[]>;
}

export type PostBroadcaster = (post: PostRecord) => Promise<void>;

export class IdempotencyConflictError extends Error {
  readonly statusCode = 409;

  constructor() {
    super('This clientRequestId was already used with a different payload.');
    this.name = 'IdempotencyConflictError';
  }
}

export class PostService {
  constructor(
    private readonly repository: PostRepository,
    private readonly broadcast: PostBroadcaster = async () => undefined,
  ) {}

  async create(authorUid: string, input: CreatePostInput): Promise<{ post: PostRecord; replayed: boolean }> {
    const normalized = {
      clientRequestId: input.clientRequestId,
      caption: input.caption.trim(),
      mediaUrl: input.mediaUrl ?? null,
    };
    const requestHash = createHash('sha256').update(JSON.stringify(normalized)).digest('hex');

    const existing = await this.repository.findByRequest(authorUid, normalized.clientRequestId);
    if (existing) {
      return this.replayOrConflict(existing, requestHash);
    }

    try {
      const post = await this.repository.create({ authorUid, ...normalized, requestHash });
      await this.broadcastSafely(post);
      return { post, replayed: false };
    } catch (error) {
      // A parallel request may have inserted the same unique key after our read.
      // Recover from MongoDB E11000 and return the cached result for an exact retry.
      if (!isDuplicateKeyError(error)) throw error;
      const racedPost = await this.repository.findByRequest(authorUid, normalized.clientRequestId);
      if (!racedPost) throw error;
      return this.replayOrConflict(racedPost, requestHash);
    }
  }

  list(limit = 30): Promise<PostRecord[]> {
    return this.repository.findLatest(Math.min(Math.max(limit, 1), 100));
  }

  private async replayOrConflict(
    existing: PostRecord & { requestHash: string },
    requestHash: string,
  ): Promise<{ post: PostRecord; replayed: boolean }> {
    if (existing.requestHash !== requestHash) throw new IdempotencyConflictError();

    // Re-broadcasting a replay is safe because every consumer deduplicates by
    // clientRequestId. It also repairs the case where the original Pusher publish
    // failed after MongoDB had already committed the post.
    const { requestHash: _requestHash, ...post } = existing;
    await this.broadcastSafely(post);
    return { post, replayed: true };
  }

  private async broadcastSafely(post: PostRecord): Promise<void> {
    try {
      await this.broadcast(post);
    } catch (error) {
      // Persistence is already committed; do not turn a successful write into an
      // ambiguous network failure merely because the realtime provider is down.
      console.error('[realtime] Post broadcast failed:', error);
    }
  }
}

function isDuplicateKeyError(error: unknown): error is { code: number } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
