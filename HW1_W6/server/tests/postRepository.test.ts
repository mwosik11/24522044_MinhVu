import { describe, expect, it, vi } from 'vitest';
import { mongo, Types } from 'mongoose';
import { Post } from '../src/models/Post.js';
import { mongoPostRepository, type NewPost } from '../src/models/postRepository.js';

const input: NewPost = {
  authorUid: 'u1',
  username: 'Alice',
  authorPhotoUrl: null,
  caption: 'cap',
  mediaUrl: 'https://cdn/x.jpg',
  clientRequestId: 'r1',
};
const at = new Date('2026-12-14T00:00:00.000Z');
const stored = { _id: new Types.ObjectId(), ...input, createdAt: at, updatedAt: at };

/** Minimal stand-in for a Mongoose query chain ending in .lean(). */
function query<T>(result: T) {
  const chain = {
    sort: () => chain,
    limit: () => chain,
    orFail: () => chain,
    lean: () => Promise.resolve(result),
  };
  return chain as never;
}

describe('mongoPostRepository', () => {
  it('lists newest first with a createdAt cursor', async () => {
    const find = vi.spyOn(Post, 'find').mockReturnValue(query([stored]));
    const posts = await mongoPostRepository.list({ limit: 5, before: at });
    expect(find).toHaveBeenCalledWith({ createdAt: { $lt: at } });
    expect(posts[0]?._id).toBe(stored._id.toString());
  });

  it('returns the existing post on replay without inserting', async () => {
    vi.spyOn(Post, 'findOne').mockReturnValue(query(stored));
    const create = vi.spyOn(Post, 'create');
    const result = await mongoPostRepository.create(input);
    expect(result.created).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });

  it('inserts when the clientRequestId is new', async () => {
    vi.spyOn(Post, 'findOne').mockReturnValue(query(null));
    vi.spyOn(Post, 'create').mockResolvedValue({ toObject: () => stored } as never);
    const result = await mongoPostRepository.create(input);
    expect(result).toMatchObject({ created: true, post: { clientRequestId: 'r1' } });
  });

  it('resolves a concurrent double-submit (E11000) to the winning document', async () => {
    const findOne = vi.spyOn(Post, 'findOne').mockReturnValueOnce(query(null)).mockReturnValueOnce(query(stored));
    const dup = new mongo.MongoServerError({ message: 'E11000 duplicate key', code: 11000 });
    vi.spyOn(Post, 'create').mockRejectedValue(dup);

    const result = await mongoPostRepository.create(input);
    expect(result).toMatchObject({ created: false, post: { _id: stored._id.toString() } });
    expect(findOne).toHaveBeenCalledTimes(2);
  });

  it('rethrows other database errors', async () => {
    vi.spyOn(Post, 'findOne').mockReturnValue(query(null));
    vi.spyOn(Post, 'create').mockRejectedValue(new Error('network'));
    await expect(mongoPostRepository.create(input)).rejects.toThrow('network');
  });
});