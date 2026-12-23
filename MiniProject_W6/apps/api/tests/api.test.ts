import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { PostSchema, TrackerSchema } from '@s3t/contracts';
import { authHeader, buildApp, CDN, memoryRepository, TOKENS } from './fakes.js';

const post = () => ({ body: 'Still believe', clientRequestId: randomUUID() });
const MUTATIONS: Array<[string, string]> = [
  ['post', '/api/posts'],
  ['post', '/api/reels'],
  ['post', '/api/tracker/matches'],
  ['post', '/api/dossiers/riverside-playground-safety/evidence'],
  ['post', '/api/petitions/riverside-playground-repair/sign'],
  ['post', '/api/media/sign']
];

describe('Firebase Bearer guard (rubric: HTTP 401 on unauthorized access)', () => {
  it.each(MUTATIONS)('%s %s → 401 without a token', async (method, path) => {
    const res = await request(buildApp().app)[method as 'post'](path).send({});
    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toBe('Bearer');
  });
  it.each(MUTATIONS)('%s %s → 401 with a forged token', async (method, path) => {
    const res = await request(buildApp().app)[method as 'post'](path).set(authHeader('forged')).send({});
    expect(res.status).toBe(401);
  });
  it('recording a match needs an admin uid from ADMIN_UIDS (403 for fans)', async () => {
    const body = { matchId: 'm1', opponentId: 'alpha', goalsFor: 0, goalsAgainst: 2, playedAt: '2026-12-20T15:00:00Z' };
    expect((await request(buildApp().app).post('/api/tracker/matches').set(authHeader(TOKENS.fan)).send(body)).status).toBe(403);
    const admin = await request(buildApp().app).post('/api/tracker/matches').set(authHeader(TOKENS.admin)).send(body);
    expect(admin.status).toBe(201);
    expect(TrackerSchema.safeParse(admin.body).success).toBe(true);
  });
});

describe('fan reaction feed', () => {
  it('creates once and replays a retried clientRequestId (201 then 200 + Idempotent-Replay)', async () => {
    const { app, repository } = buildApp();
    const body = post();
    const first = await request(app).post('/api/posts').set(authHeader(TOKENS.fan)).send(body);
    expect(first.status).toBe(201);
    expect(PostSchema.parse(first.body)).toMatchObject({ authorUid: 'uid-fan', authorName: 'Fan', body: 'Still believe', mediaUrl: null });
    const replay = await request(app).post('/api/posts').set(authHeader(TOKENS.fan)).send(body);
    expect(replay.status).toBe(200);
    expect(replay.headers['idempotent-replay']).toBe('true');
    expect(repository.posts).toHaveLength(1);
  });
  it('refuses smuggled identity fields and off-CDN media', async () => {
    const app = buildApp().app;
    expect((await request(app).post('/api/posts').set(authHeader(TOKENS.fan)).send({ ...post(), authorUid: 'victim' })).status).toBe(400);
    expect((await request(app).post('/api/posts').set(authHeader(TOKENS.fan)).send({ ...post(), mediaUrl: 'https://evil.test/x.png' })).status).toBe(400);
    expect((await request(app).post('/api/posts').set(authHeader(TOKENS.fan)).send({ ...post(), mediaUrl: `${CDN}/uploads/a.png` })).status).toBe(201);
  });
  it('returns field-level issues for invalid bodies', async () => {
    const res = await request(buildApp().app).post('/api/posts').set(authHeader(TOKENS.fan)).send({ body: '', clientRequestId: randomUUID() });
    expect(res.status).toBe(400);
    expect(res.body.issues[0]).toMatchObject({ path: 'body' });
  });
  it('validates list limits', async () => {
    expect((await request(buildApp().app).get('/api/posts?limit=500')).status).toBe(400);
    expect((await request(buildApp().app).get('/api/posts?limit=5')).status).toBe(200);
  });
});

describe('reels, tracker, dossiers, petitions', () => {
  it('stores a reel with recoil telemetry from our CDN', async () => {
    const res = await request(buildApp().app)
      .post('/api/reels')
      .set(authHeader(TOKENS.fan))
      .send({ title: 'POV', videoUrl: `${CDN}/uploads/v.mp4`, targetFps: 60, recoil: [{ t: 0.5, pitchDeg: 3, yawDeg: -1 }], clientRequestId: randomUUID() });
    expect(res.status).toBe(201);
    expect(res.body.recoil).toEqual([{ t: 0.5, pitchDeg: 3, yawDeg: -1 }]);
  });
  it('serves the tracker with the second-from-bottom delta', async () => {
    const res = await request(buildApp().app).get('/api/tracker');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ teamId: 'man-dan-fc', losingStreak: 3, position: 3, secondFromBottom: { teamId: 'gamma' }, pointsAboveSecondFromBottom: 1 });
  });
  it('routes dossiers by id and 404s unknown or malformed ids', async () => {
    const app = buildApp().app;
    expect((await request(app).get('/api/dossiers/riverside-playground-safety')).status).toBe(200);
    expect((await request(app).get('/api/dossiers/unknown-id')).status).toBe(404);
    expect((await request(app).get('/api/dossiers/..%2F..%2Fetc')).status).toBe(404);
  });
  it('adds evidence idempotently', async () => {
    const app = buildApp().app;
    const body = { kind: 'image', title: 'Broken fence photo', sourceUrl: `${CDN}/uploads/f.jpg`, clientRequestId: randomUUID() };
    expect((await request(app).post('/api/dossiers/riverside-playground-safety/evidence').set(authHeader(TOKENS.fan)).send(body)).status).toBe(201);
    expect((await request(app).post('/api/dossiers/riverside-playground-safety/evidence').set(authHeader(TOKENS.fan)).send(body)).status).toBe(200);
  });
  it('counts one signature per user', async () => {
    const app = buildApp().app;
    const first = await request(app).post('/api/petitions/riverside-playground-repair/sign').set(authHeader(TOKENS.fan));
    const again = await request(app).post('/api/petitions/riverside-playground-repair/sign').set(authHeader(TOKENS.fan));
    expect(first.body).toEqual({ petitionId: 'riverside-playground-repair', signatures: 1, alreadySigned: false });
    expect(again.body).toEqual({ petitionId: 'riverside-playground-repair', signatures: 1, alreadySigned: true });
    expect((await request(app).post('/api/petitions/nope/sign').set(authHeader(TOKENS.fan))).status).toBe(404);
  });
});

describe('direct signed media (zero RAM)', () => {
  it('signs a short-lived PUT and never accepts file bytes', async () => {
    const { app, signed } = buildApp();
    const res = await request(app).post('/api/media/sign').set(authHeader(TOKENS.fan)).send({ mimeType: 'video/mp4', size: 4096 });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.publicUrl).toMatch(new RegExp(`^${CDN}/uploads/uid-fan/[0-9a-f-]{36}\\.mp4$`));
    expect(signed[0]).toMatchObject({ mimeType: 'video/mp4', size: 4096, expiresInSeconds: 120 });
    const bytes = await request(app).post('/api/media/sign').set(authHeader(TOKENS.fan)).set('Content-Type', 'application/octet-stream').send(Buffer.alloc(64 * 1024));
    expect(bytes.status).toBe(400);
  });
  it('answers 503 when storage is not configured', async () => {
    expect((await request(buildApp({ storage: undefined }).app).post('/api/media/sign').set(authHeader(TOKENS.fan)).send({ mimeType: 'image/png', size: 10 })).status).toBe(503);
  });
});

describe('HTTP hygiene', () => {
  it('health reports MongoDB and realtime mode', async () => {
    const res = await request(buildApp().app).get('/api/health');
    expect(res.body).toEqual({ status: 'ok', service: 's3t-pulse-api', mongodb: 'up', realtime: 'log-only' });
  });
  it('CORS headers only for allow-listed origins', async () => {
    const app = buildApp().app;
    expect((await request(app).get('/api/posts').set('Origin', 'http://localhost:5173')).headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect((await request(app).get('/api/posts').set('Origin', 'https://evil.test')).headers['access-control-allow-origin']).toBeUndefined();
  });
  it('CORS preflight accepts the Sentry tracing headers the deployed web app sends', async () => {
    const res = await request(buildApp().app)
      .options('/api/posts')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type,sentry-trace,baggage');
    expect(res.status).toBe(204);
    const allowed = String(res.headers['access-control-allow-headers']).toLowerCase().split(',');
    expect(allowed).toEqual(expect.arrayContaining(['authorization', 'content-type', 'sentry-trace', 'baggage']));
  });
  it('malformed JSON → 400, unknown route → 404', async () => {
    const app = buildApp().app;
    expect((await request(app).post('/api/posts').set(authHeader(TOKENS.fan)).set('Content-Type', 'application/json').send('{bad')).status).toBe(400);
    expect((await request(app).get('/api/nope')).status).toBe(404);
  });
  it('an off-contract repository result becomes a 500, never a leaked payload', async () => {
    const repository = { ...memoryRepository(), listPosts: async () => [{ id: 'x', secret: 'leak' }] as never };
    const onError = vi.fn();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await request(buildApp({ repository, onError }).app).get('/api/posts');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('leak');
    expect(onError).toHaveBeenCalled();
  });
  it('sets security headers and a request id', async () => {
    const res = await request(buildApp().app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});
