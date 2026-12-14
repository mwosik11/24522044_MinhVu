import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildTestApp, bearer, OTHER_TOKEN } from './helpers.js';

const signBody = { mimeType: 'image/png', size: 1024 };

describe('requireAuth (Firebase Bearer guard)', () => {
  const { app } = buildTestApp();

  it('rejects a request without Authorization with 401', async () => {
    const res = await request(app).post('/api/v2/media/sign').send(signBody);
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/Bearer/);
  });

  it.each([
    ['Basic dXNlcjpwYXNz'],
    ['Bearer'],
    ['Bearer not-a-jwt'],
    ['bearer header.payload.signature'],
  ])('rejects malformed header %j with 401', async (header) => {
    const res = await request(app).post('/api/v2/media/sign').set('Authorization', header).send(signBody);
    expect(res.status).toBe(401);
  });

  it('rejects an expired/invalid token with 401 without leaking the reason', async () => {
    const res = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', bearer('expired.token.value'))
      .send(signBody);
    expect(res.status).toBe(401);
    expect(JSON.stringify(res.body)).not.toContain('id-token-expired');
  });

  it('lets a valid token through', async () => {
    const res = await request(app).post('/api/v2/media/sign').set('Authorization', bearer(OTHER_TOKEN)).send(signBody);
    expect(res.status).toBe(200);
  });

  it('checks auth before validating the body (no schema hints to anonymous callers)', async () => {
    const res = await request(app).post('/api/v2/posts').send({ nonsense: true });
    expect(res.status).toBe(401);
  });
});