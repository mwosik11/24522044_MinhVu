import { describe, expect, it } from 'vitest';
import { Post, toPostDTO, type PostDoc } from '../src/models/Post.js';

describe('Post model (Mongoose 8)', () => {
  it('has timestamps and no __v', () => {
    expect(Post.schema.get('timestamps')).toBe(true);
    expect(Post.schema.get('versionKey')).toBe(false);
  });

  it('indexes createdAt for newest-first feeds', () => {
    const indexes = Post.schema.indexes().map(([fields]) => fields);
    expect(indexes).toContainEqual({ createdAt: -1 });
  });

  it('enforces one post per (authorUid, clientRequestId)', () => {
    const unique = Post.schema.indexes().find(([fields]) => 'clientRequestId' in fields);
    expect(unique?.[0]).toEqual({ authorUid: 1, clientRequestId: 1 });
    expect(unique?.[1]).toMatchObject({ unique: true });
  });

  it('requires author, caption, mediaUrl and clientRequestId', () => {
    const err = new Post({}).validateSync();
    expect(Object.keys(err?.errors ?? {}).sort()).toEqual(
      ['authorUid', 'caption', 'clientRequestId', 'mediaUrl', 'username'].sort(),
    );
  });

  it('caps caption length', () => {
    const err = new Post({
      authorUid: 'u',
      username: 'n',
      caption: 'x'.repeat(501),
      mediaUrl: 'https://cdn/x.jpg',
      clientRequestId: 'id',
    }).validateSync();
    expect(err?.errors.caption).toBeDefined();
  });

  it('serialises ObjectId and Dates to strings', () => {
    const doc = new Post({
      authorUid: 'u1',
      username: 'Name',
      caption: 'cap',
      mediaUrl: 'https://cdn/x.jpg',
      clientRequestId: 'r1',
    });
    const now = new Date('2026-12-14T10:00:00.000Z');
    const dto = toPostDTO({ ...doc.toObject(), createdAt: now, updatedAt: now } as PostDoc);
    expect(dto).toEqual({
      _id: doc._id.toString(),
      authorUid: 'u1',
      username: 'Name',
      authorPhotoUrl: null,
      caption: 'cap',
      mediaUrl: 'https://cdn/x.jpg',
      clientRequestId: 'r1',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    });
  });
});