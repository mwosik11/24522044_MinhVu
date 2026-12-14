import { randomUUID } from 'node:crypto';
import { createApp } from '../src/app.js';
import { createR2Signer, createCloudinarySigner, type MediaSigner } from '../src/lib/storage.js';
import type { AuthUser, TokenVerifier } from '../src/middleware/requireAuth.js';
import type { FeedPublisher } from '../src/lib/publisher.js';
import type { PostRepository, NewPost } from '../src/models/postRepository.js';
import type { PostDTO } from '../src/schemas/post.js';

export const VALID_TOKEN = 'header.payload.signature';
export const OTHER_TOKEN = 'other.payload.signature';
export const CDN = 'https://cdn.test.example';
export const ORIGIN = 'http://localhost:5173';

export const ALICE: AuthUser = {
  uid: 'alice-uid-123',
  name: 'Alice Nguyen',
  email: 'alice@example.com',
  picture: 'https://example.com/alice.png',
};
export const BOB: AuthUser = { uid: 'bob-uid-456', name: null, email: 'bob@example.com', picture: null };

/** Accepts exactly two known tokens; anything else behaves like an expired token. */
export const fakeVerifier: TokenVerifier = async (token) => {
  if (token === VALID_TOKEN) return ALICE;
  if (token === OTHER_TOKEN) return BOB;
  throw new Error('auth/id-token-expired');
};

export function bearer(token = VALID_TOKEN): string {
  return `Bearer ${token}`;
}

export function testR2Signer(): MediaSigner {
  return createR2Signer({
    bucket: 'evidence-bucket',
    cdnBaseUrl: CDN,
    accessKeyId: 'AKIATESTKEY',
    secretAccessKey: 'test-secret-key',
    accountId: 'acc123',
  });
}

export function testCloudinarySigner(): MediaSigner {
  return createCloudinarySigner({
    cloudName: 'demo-cloud',
    apiKey: '123456789',
    apiSecret: 'cloudinary-test-secret',
    now: () => 1_800_000_000,
  });
}

/** In-memory PostRepository with the same idempotency contract as the Mongo one. */
export function memoryRepo(seed: PostDTO[] = []): PostRepository & { posts: PostDTO[] } {
  const posts = [...seed];
  return {
    posts,
    async list({ limit, before }) {
      return posts
        .filter((p) => !before || new Date(p.createdAt) < before)
        .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
    },
    async create(input: NewPost) {
      const existing = posts.find(
        (p) => p.authorUid === input.authorUid && p.clientRequestId === input.clientRequestId,
      );
      if (existing) return { post: existing, created: false };
      const now = new Date().toISOString();
      const post: PostDTO = { _id: randomUUID().replaceAll('-', '').slice(0, 24), ...input, createdAt: now, updatedAt: now };
      posts.push(post);
      return { post, created: true };
    },
  };
}

export function recordingPublisher(): FeedPublisher & { published: PostDTO[] } {
  const published: PostDTO[] = [];
  return {
    published,
    async postInserted(post) {
      published.push(post);
    },
  };
}

export function buildTestApp(overrides: Partial<Parameters<typeof createApp>[0]> = {}) {
  const repo = memoryRepo();
  const publisher = recordingPublisher();
  const app = createApp({
    verifyToken: fakeVerifier,
    signer: testR2Signer(),
    repo,
    publisher,
    allowedOrigins: [ORIGIN],
    ...overrides,
  });
  return { app, repo, publisher };
}

export function makePost(overrides: Partial<PostDTO> = {}): PostDTO {
  const createdAt = overrides.createdAt ?? new Date().toISOString();
  return {
    _id: randomUUID().replaceAll('-', '').slice(0, 24),
    authorUid: ALICE.uid,
    username: 'Alice Nguyen',
    authorPhotoUrl: null,
    caption: 'Handcam clip round 3',
    mediaUrl: `${CDN}/evidence/${ALICE.uid}/${randomUUID()}.jpg`,
    clientRequestId: randomUUID(),
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}