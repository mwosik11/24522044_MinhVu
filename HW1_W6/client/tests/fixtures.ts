import type { Post } from '../src/types/post';

let seq = 0;

export function makePost(overrides: Partial<Post> = {}): Post {
  seq += 1;
  const createdAt = overrides.createdAt ?? new Date(Date.UTC(2026, 11, 14, 10, seq)).toISOString();
  return {
    _id: `65f0000000000000000000${String(seq).padStart(2, '0')}`,
    authorUid: `user-${seq}`,
    username: `Người dùng ${seq}`,
    authorPhotoUrl: null,
    caption: `Bằng chứng số ${seq}`,
    mediaUrl: `https://cdn.example/evidence/user-${seq}/${seq}.jpg`,
    clientRequestId: crypto.randomUUID(),
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}