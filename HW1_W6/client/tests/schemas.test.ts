import { describe, expect, it } from 'vitest';
import { PostSchema, SignedUploadSchema } from '../src/types/post';
import { deriveStories } from '../src/features/feed/stories';
import { makePost } from './fixtures';

describe('PostSchema (runtime boundary for REST + Pusher)', () => {
  it('accepts a server post', () => {
    expect(PostSchema.safeParse(makePost()).success).toBe(true);
  });

  it.each([
    ['missing _id', { _id: undefined }],
    ['http media', { mediaUrl: 'http://cdn.example/x.jpg' }],
    ['javascript: media', { mediaUrl: 'javascript:alert(1)' }],
    ['bad date', { createdAt: 'hôm qua' }],
  ])('rejects %s', (_label, override) => {
    expect(PostSchema.safeParse({ ...makePost(), ...override }).success).toBe(false);
  });
});

describe('SignedUploadSchema', () => {
  it('discriminates R2 and Cloudinary responses', () => {
    const r2 = SignedUploadSchema.parse({
      provider: 'r2',
      method: 'PUT',
      uploadUrl: 'https://b.acc.r2.cloudflarestorage.com/k?X-Amz-Signature=1',
      headers: { 'Content-Type': 'image/png' },
      publicUrl: 'https://cdn.example/k',
      key: 'k',
      expiresIn: 120,
    });
    expect(r2.provider).toBe('r2');
    expect(() => SignedUploadSchema.parse({ provider: 'gridfs' })).toThrow();
  });
});

describe('deriveStories', () => {
  it('takes the newest confirmed post per author', () => {
    const a1 = makePost({ authorUid: 'a' });
    const b1 = makePost({ authorUid: 'b' });
    const a2 = makePost({ authorUid: 'a' });
    const pending = makePost({ authorUid: 'c' });
    const stories = deriveStories([
      { post: pending, sync: 'pending' },
      { post: a1, sync: 'confirmed' },
      { post: b1, sync: 'confirmed' },
      { post: a2, sync: 'confirmed' },
    ]);
    expect(stories.map((p) => p._id)).toEqual([a1._id, b1._id]);
  });

  it('caps the strip length', () => {
    const items = Array.from({ length: 20 }, () => ({ post: makePost(), sync: 'confirmed' as const }));
    expect(deriveStories(items, 5)).toHaveLength(5);
  });
});