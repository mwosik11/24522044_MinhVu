import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildTestApp, bearer, ORIGIN } from './helpers.js';
import type { PostRepository } from '../src/models/postRepository.js';

describe('app hardening', () => {
  const { app } = buildTestApp();

  it('exposes a health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body).toEqual({ status: 'ok', storage: 'r2' });
  });

  it('sets security headers and hides Express', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  it('allows CORS only for the configured client origin', async () => {
    const ok = await request(app).get('/api/health').set('Origin', ORIGIN);
    expect(ok.headers['access-control-allow-origin']).toBe(ORIGIN);
    const evil = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns JSON 404 for unknown routes', async () => {
    const res = await request(app).get('/api/v1/posts');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/);
  });

  it('answers malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/api/v2/media/sign')
      .set('Authorization', bearer())
      .set('Content-Type', 'application/json')
      .send('{"mimeType":');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Malformed JSON body');
  });

  it('refuses oversized JSON bodies with 413 (binaries never go through the API)', async () => {
    const res = await request(app)
      .post('/api/v2/posts')
      .set('Authorization', bearer())
      .send({ caption: 'x'.repeat(20_000) });
    expect(res.status).toBe(413);
  });

  it('turns rejected async handlers into a generic 500 (Express 5 promise support)', async () => {
    const failing: PostRepository = {
      list: () => Promise.reject(new Error('db down: mongodb://user:pass@host')),
      create: () => Promise.reject(new Error('unused')),
    };
    const { app: broken } = buildTestApp({ repo: failing });
    const original = console.error;
    console.error = () => {};
    try {
      const res = await request(broken).get('/api/v2/posts');
      expect(res.status).toBe(500);
      expect(JSON.stringify(res.body)).not.toContain('pass');
    } finally {
      console.error = original;
    }
  });
});