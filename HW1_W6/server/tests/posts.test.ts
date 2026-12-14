import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildTestApp, bearer, makePost, ALICE, BOB, CDN, OTHER_TOKEN, testCloudinarySigner } from './helpers.js';

const aliceMedia = () => `${CDN}/evidence/${ALICE.uid}/${randomUUID()}.jpg`;

function validBody(overrides: Record<string, unknown> = {}) {
  return { caption: '  Clip vòng bo 5, góc nhìn handcam  ', mediaUrl: aliceMedia(), clientRequestId: randomUUID(), ...overrides };
}

describe('GET /api/v2/posts', () => {
  it('is public and returns newest first', async () => {
    const older = makePost({ createdAt: '2026-12-01T00:00:00.000Z' });
    const newer = makePost({ createdAt: '2026-12-10T00:00:00.000Z' });
    const { app, repo } = buildTestApp();
    repo.posts.push(older, newer);

    const res = await request(app).get('/api/v2/posts');
    expect(res.status).toBe(200);
    expect(res.body.map((p: { _id: string }) => p._id)).toEqual([newer._id, older._id]);
  });

  it('supports limit and before cursor', async () => {
    const { app, repo } = buildTestApp();
    for (let d = 1; d <= 5; d++) repo.posts.push(makePost({ createdAt: `2026-12-0${d}T00:00:00.000Z` }));

    const res = await request(app).get('/api/v2/posts').query({ limit: 2, before: '2026-12-04T00:00:00.000Z' });
    expect(res.body.map((p: { createdAt: string }) => p.createdAt)).toEqual([
      '2026-12-03T00:00:00.000Z',
      '2026-12-02T00:00:00.000Z',
    ]);
  });

  it.each([{ limit: 0 }, { limit: 500 }, { before: 'yesterday' }])('rejects bad query %j with 400', async (query) => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/v2/posts').query(query);
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v2/posts', () => {
  it('requires a Bearer token (401)', async () => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/v2/posts').send(validBody());
    expect(res.status).toBe(401);
  });

  it('creates a post from the verified identity and broadcasts it once', async () => {
    const { app, publisher } = buildTestApp();
    const body = validBody({ authorUid: undefined });
    const res = await request(app).post('/api/v2/posts').set('Authorization', bearer()).send(body);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      authorUid: ALICE.uid,
      username: 'Alice Nguyen',
      authorPhotoUrl: ALICE.picture,
      caption: 'Clip vòng bo 5, góc nhìn handcam',
      mediaUrl: body.mediaUrl,
      clientRequestId: body.clientRequestId,
    });
    expect(publisher.published).toHaveLength(1);
    expect(publisher.published[0]?._id).toBe(res.body._id);
  });

  it('ignores identity fields in the body (strict schema rejects them)', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', bearer())
      .send(validBody({ authorUid: BOB.uid }));
    expect(res.status).toBe(400);
  });

  it('is idempotent per clientRequestId: replay returns 200 and does not re-broadcast', async () => {
    const { app, repo, publisher } = buildTestApp();
    const body = validBody();
    const first = await request(app).post('/api/v2/posts').set('Authorization', bearer()).send(body);
    const second = await request(app).post('/api/v2/posts').set('Authorization', bearer()).send(body);

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body._id).toBe(first.body._id);
    expect(repo.posts).toHaveLength(1);
    expect(publisher.published).toHaveLength(1);
  });

  it.each([
    ['empty caption', { caption: '   ' }],
    ['caption too long', { caption: 'x'.repeat(501) }],
    ['http media', { mediaUrl: `http://cdn.test.example/evidence/${ALICE.uid}/x.jpg` }],
    ['non-uuid request id', { clientRequestId: '42' }],
  ])('rejects %s with 400', async (_label, override) => {
    const { app } = buildTestApp();
    const res = await request(app).post('/api/v2/posts').set('Authorization', bearer()).send(validBody(override));
    expect(res.status).toBe(400);
  });

  it.each([
    ['an arbitrary host', 'https://evil.example/evidence/alice-uid-123/a.jpg'],
    ["another user's upload", `${CDN}/evidence/${BOB.uid}/${randomUUID()}.jpg`],
    ['a path traversal', `${CDN}/evidence/${ALICE.uid}/../${BOB.uid}/${randomUUID()}.jpg`],
    ['a non-image extension', `${CDN}/evidence/${ALICE.uid}/${randomUUID()}.html`],
  ])('rejects mediaUrl from %s with 400', async (_label, mediaUrl) => {
    const { app, publisher } = buildTestApp();
    const res = await request(app).post('/api/v2/posts').set('Authorization', bearer()).send(validBody({ mediaUrl }));
    expect(res.status).toBe(400);
    expect(publisher.published).toHaveLength(0);
  });

  it("does not let Bob claim Alice's media", async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', bearer(OTHER_TOKEN))
      .send(validBody());
    expect(res.status).toBe(400);
  });

  it('falls back to the email prefix when the token has no display name', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', bearer(OTHER_TOKEN))
      .send(validBody({ mediaUrl: `${CDN}/evidence/${BOB.uid}/${randomUUID()}.png` }));
    expect(res.status).toBe(201);
    expect(res.body.username).toBe('bob');
  });

  it('accepts Cloudinary secure_url issued for the caller', async () => {
    const { app } = buildTestApp({ signer: testCloudinarySigner() });
    const mediaUrl = `https://res.cloudinary.com/demo-cloud/image/upload/v1800000000/evidence-feed/${ALICE.uid}/${randomUUID()}.webp`;
    const res = await request(app).post('/api/v2/posts').set('Authorization', bearer()).send(validBody({ mediaUrl }));
    expect(res.status).toBe(201);
  });
});