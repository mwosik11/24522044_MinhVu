import { mongo } from 'mongoose';
import { Post, toPostDTO, type PostDoc } from './Post.js';
import type { PostDTO } from '../schemas/post.js';

export interface NewPost {
  authorUid: string;
  username: string;
  authorPhotoUrl: string | null;
  caption: string;
  mediaUrl: string;
  clientRequestId: string;
}

export interface CreateResult {
  post: PostDTO;
  /** false when the clientRequestId was already stored (idempotent replay) */
  created: boolean;
}

/** Persistence boundary: routes depend on this interface, tests swap in a fake. */
export interface PostRepository {
  list(options: { limit: number; before?: Date | undefined }): Promise<PostDTO[]>;
  create(input: NewPost): Promise<CreateResult>;
}

function isDuplicateKeyError(err: unknown): boolean {
  return err instanceof mongo.MongoServerError && err.code === 11000;
}

export const mongoPostRepository: PostRepository = {
  async list({ limit, before }) {
    const filter = before ? { createdAt: { $lt: before } } : {};
    const docs = await Post.find(filter).sort({ createdAt: -1 }).limit(limit).lean<PostDoc[]>();
    return docs.map(toPostDTO);
  },

  async create(input) {
    const existing = await Post.findOne({
      authorUid: input.authorUid,
      clientRequestId: input.clientRequestId,
    }).lean<PostDoc>();
    if (existing) return { post: toPostDTO(existing), created: false };

    try {
      const doc = await Post.create(input);
      return { post: toPostDTO(doc.toObject() as PostDoc), created: true };
    } catch (err) {
      // Two concurrent submits raced past findOne: the unique index decides the winner
      if (!isDuplicateKeyError(err)) throw err;
      const winner = await Post.findOne({
        authorUid: input.authorUid,
        clientRequestId: input.clientRequestId,
      })
        .orFail()
        .lean<PostDoc>();
      return { post: toPostDTO(winner), created: false };
    }
  },
};