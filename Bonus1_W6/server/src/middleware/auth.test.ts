import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAuthMiddleware, type AuthenticatedRequest } from './auth';

function appWith(verify = vi.fn(async (token: string) => {
  if (token !== 'good-token') throw new Error('invalid');
  return { uid: 'firebase-uid-1' };
})) {
  const app = express();
  app.post('/probe', createAuthMiddleware(verify), (req, res) => {
    res.json({ uid: (req as AuthenticatedRequest).authUser?.uid });
  });
  return { app, verify };
}

afterEach(() => vi.unstubAllEnvs());

describe('createAuthMiddleware', () => {
  it('accepts a verified Firebase ID token and uses its uid as the author', async () => {
    vi.stubEnv('ALLOW_DEMO_AUTH', 'false');
    const { app } = appWith();
    const res = await request(app).post('/probe').set('Authorization', 'Bearer good-token');
    expect(res.body).toEqual({ uid: 'firebase-uid-1' });
  });

  it('401 for a missing or invalid token when demo auth is off', async () => {
    vi.stubEnv('ALLOW_DEMO_AUTH', 'false');
    const { app } = appWith();
    expect((await request(app).post('/probe')).status).toBe(401);
    expect((await request(app).post('/probe').set('Authorization', 'Bearer forged')).status).toBe(401);
  });

  it('demo mode (non-production only) takes the X-Demo-User header', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('ALLOW_DEMO_AUTH', 'true');
    const { app, verify } = appWith();
    const res = await request(app).post('/probe').set('X-Demo-User', 'alice');
    expect(res.body).toEqual({ uid: 'alice' });
    expect(verify).not.toHaveBeenCalled();
  });

  it('a real Bearer token wins over demo mode (so a signed-in user is never re-labelled)', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('ALLOW_DEMO_AUTH', 'true');
    const { app } = appWith();
    const res = await request(app).post('/probe').set('Authorization', 'Bearer good-token').set('X-Demo-User', 'alice');
    expect(res.body).toEqual({ uid: 'firebase-uid-1' });
  });

  it('ALLOW_DEMO_AUTH is ignored in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_DEMO_AUTH', 'true');
    const { app } = appWith();
    expect((await request(app).post('/probe').set('X-Demo-User', 'mallory')).status).toBe(401);
  });
});
