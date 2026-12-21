import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { createApp } from '../app';
import { PostService, type PostBroadcaster } from '../services/postService';
import { MemoryPostRepository } from '../testing/memoryPostRepository';

const body = {
  clientRequestId: '0b9f3c1e-8a4d-4c2b-9e7f-1a2b3c4d5e6f',
  caption: 'Petition signature #1',
  mediaUrl: null,
};

let repository: MemoryPostRepository;
let broadcast: Mock<PostBroadcaster>;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('ALLOW_DEMO_AUTH', 'true');
  repository = new MemoryPostRepository();
  broadcast = vi.fn<PostBroadcaster>(async () => undefined);
  app = createApp(new PostService(repository, broadcast));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('POST /api/v2/posts — Express 5 idempotency contract', () => {
  it('201 on first write, then a cached 200 replay with the same _id for an exact retry', async () => {
    const first = await request(app).post('/api/v2/posts').send(body);
    const retry = await request(app).post('/api/v2/posts').send(body);

    expect(first.status).toBe(201);
    expect(first.headers['idempotency-replayed']).toBe('false');
    expect(first.body.replayed).toBe(false);

    expect(retry.status).toBe(200);
    expect(retry.headers['idempotency-replayed']).toBe('true');
    expect(retry.body.post._id).toBe(first.body.post._id);
    expect(repository.createCalls).toBe(1); // the retry never reached the insert
  });

  it('a burst of 10 parallel double-submits stores exactly one post', async () => {
    const responses = await Promise.all(
      Array.from({ length: 10 }, () => request(app).post('/api/v2/posts').send(body)),
    );

    expect(responses.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 200, 200, 200, 200, 200, 201]);
    expect(new Set(responses.map((r) => r.body.post._id)).size).toBe(1);
    expect(await repository.findLatest(50)).toHaveLength(1);
  });

  it('409 when the same clientRequestId is reused with a different payload', async () => {
    await request(app).post('/api/v2/posts').send(body);
    const conflict = await request(app).post('/api/v2/posts').send({ ...body, caption: 'Tampered caption' });

    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await repository.findLatest(50)).toHaveLength(1);
  });

  it('scopes the idempotency key per author: another user with the same UUID gets their own post', async () => {
    const alice = await request(app).post('/api/v2/posts').set('X-Demo-User', 'alice').send(body);
    const bob = await request(app).post('/api/v2/posts').set('X-Demo-User', 'bob').send(body);

    expect(alice.status).toBe(201);
    expect(bob.status).toBe(201);
    expect(bob.body.post._id).not.toBe(alice.body.post._id);
  });

  it('treats whitespace-only differences as the same request (normalized hash)', async () => {
    await request(app).post('/api/v2/posts').send(body);
    const retry = await request(app).post('/api/v2/posts').send({ ...body, caption: `  ${body.caption}  ` });
    expect(retry.status).toBe(200);
  });

  it('400 with field details for an invalid payload, and for malformed JSON', async () => {
    const invalid = await request(app).post('/api/v2/posts').send({ clientRequestId: 'not-a-uuid', caption: '   ' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.details.map((d: { path: string }) => d.path)).toEqual(expect.arrayContaining(['clientRequestId', 'caption']));

    const malformed = await request(app).post('/api/v2/posts').set('Content-Type', 'application/json').send('{"broken');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error).toBe('Malformed JSON request body.');
  });

  it('broadcasts the canonical post to Pusher, and a replay re-broadcasts the same record', async () => {
    const first = await request(app).post('/api/v2/posts').send(body);
    await request(app).post('/api/v2/posts').send(body);

    expect(broadcast).toHaveBeenCalledTimes(2);
    expect(broadcast.mock.calls[0]![0]).toEqual(first.body.post);
    expect(broadcast.mock.calls[1]![0]).toEqual(first.body.post);
  });

  it('never leaks the internal requestHash to clients', async () => {
    const res = await request(app).post('/api/v2/posts').send(body);
    const list = await request(app).get('/api/v2/posts');
    expect(res.body.post).not.toHaveProperty('requestHash');
    expect(list.body[0]).not.toHaveProperty('requestHash');
  });
});

describe('authentication guard', () => {
  it('ignores ALLOW_DEMO_AUTH in production and requires a Bearer token (401)', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const res = await request(app).post('/api/v2/posts').set('X-Demo-User', 'mallory').send(body);
    expect(res.status).toBe(401);
    expect(repository.createCalls).toBe(0);
  });

  it('GET is public and returns newest first', async () => {
    await request(app).post('/api/v2/posts').send(body);
    await new Promise((r) => setTimeout(r, 5));
    await request(app).post('/api/v2/posts').send({ ...body, clientRequestId: '1b9f3c1e-8a4d-4c2b-9e7f-1a2b3c4d5e6f', caption: 'Second' });
    const list = await request(app).get('/api/v2/posts');
    expect(list.status).toBe(200);
    expect(list.body.map((p: { caption: string }) => p.caption)).toEqual(['Second', 'Petition signature #1']);
  });
});
