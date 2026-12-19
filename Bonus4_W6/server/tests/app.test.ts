import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { EvidenceStore } from '../src/lib/evidenceStore.js';
import { tokenize, SUMMARY_TEXT } from '../src/routes/aiStream.js';
import { HSTS_MAX_AGE_SECONDS } from '../src/security/headers.js';
import { JPEG_32x24, makePng, SPOOFS, WEBP_LOSSY_32x24 } from './fixtures.js';

const ALLOWED = 'http://localhost:5173';
const env = (extra: Record<string, string> = {}) =>
  loadEnv({ NODE_ENV: 'test', CLIENT_ORIGINS: ALLOWED, MAX_UPLOAD_BYTES: '65536', AI_TOKEN_INTERVAL_MS: '0', ...extra });
const app = (extra: Record<string, string> = {}, uploadsPerMinute = 1000) => createApp({ env: env(extra), uploadsPerMinute });

const upload = (a: ReturnType<typeof app>, buf: Buffer, filename: string, contentType: string, origin = ALLOWED) =>
  request(a).post('/api/v1/evidence').set('Origin', origin).attach('image', buf, { filename, contentType });

describe('enterprise security headers', () => {
  it('sends a strict CSP, HSTS preload, nosniff and friends on every response', async () => {
    const res = await request(app()).get('/api/health');
    expect(res.status).toBe(200);
    const csp = res.headers['content-security-policy'];
    for (const directive of [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]) {
      expect(csp).toContain(directive);
    }
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
    expect(res.headers['strict-transport-security']).toBe(`max-age=${HSTS_MAX_AGE_SECONDS}; includeSubDomains; preload`);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('adds upgrade-insecure-requests only in production', async () => {
    const dev = await request(app()).get('/api/health');
    const prod = await request(app({ NODE_ENV: 'production' })).get('/api/health');
    expect(dev.headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
    expect(prod.headers['content-security-policy']).toContain('upgrade-insecure-requests');
  });

  it('never leaks a stack trace for malformed JSON', async () => {
    const res = await request(app()).post('/api/health').set('Content-Type', 'application/json').send('{"broken');
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.js|SyntaxError/);
  });
});

describe('granular CORS allowlist', () => {
  it('echoes only an allowed origin, never "*"', async () => {
    const ok = await request(app()).get('/api/health').set('Origin', ALLOWED);
    expect(ok.headers['access-control-allow-origin']).toBe(ALLOWED);
    const evil = await request(app()).get('/api/health').set('Origin', 'https://evil.example');
    expect(evil.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers preflight for allowed origins with the narrow method/header list', async () => {
    const res = await request(app()).options('/api/v1/evidence').set('Origin', ALLOWED).set('Access-Control-Request-Method', 'POST');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-methods']).toBe('GET,POST');
    expect(res.headers['access-control-allow-credentials']).toBeUndefined();
  });

  it('refuses state-changing requests from a foreign origin before the handler runs (403)', async () => {
    const store = new EvidenceStore();
    const a = createApp({ env: env(), store });
    const res = await upload(a, makePng(), 'x.png', 'image/png', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(store.size).toBe(0);
  });

  it('rejects an invalid origin list at startup', () => {
    expect(() => env({ CLIENT_ORIGINS: 'http://localhost:5173/' })).toThrow(/exact origin/);
    expect(() => env({ CLIENT_ORIGINS: '*' })).toThrow(/exact origin/);
  });
});

describe('POST /api/v1/evidence — magic-byte upload validation', () => {
  it.each([
    ['PNG', makePng(10, 8), 'evidence.png', 'image/png', 10, 8],
    ['JPEG', JPEG_32x24, 'evidence.JPG', 'image/jpeg', 32, 24],
    ['WebP', WEBP_LOSSY_32x24, 'evidence.webp', 'image/webp', 32, 24],
  ])('accepts a real %s and reports what the bytes say', async (_n, buf, name, type, width, height) => {
    const res = await upload(app(), buf, name, type);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ type, width, height, bytes: buf.length });
    expect(res.body.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(res.body)).not.toContain(name); // client file name is never echoed
  });

  it.each([
    ['HTML disguised as PNG', SPOOFS.htmlAsPng, 'cat.png', 'image/png'],
    ['PHP shell disguised as JPEG', SPOOFS.phpAsJpeg, 'cat.jpg', 'image/jpeg'],
    ['Windows exe disguised as PNG', SPOOFS.windowsExe, 'cat.png', 'image/png'],
    ['PNG polyglot with trailing script', SPOOFS.pngPolyglot, 'cat.png', 'image/png'],
    ['JPEG with appended ZIP', SPOOFS.jpegWithZip, 'cat.jpg', 'image/jpeg'],
    ['SVG with script', SPOOFS.svgWithScript, 'cat.svg', 'image/svg+xml'],
  ])('rejects %s with 415', async (_n, buf, name, type) => {
    const res = await upload(app(), buf, name, type);
    expect(res.status).toBe(415);
    expect(res.body.error).toMatch(/^Rejected:/);
  });

  it('rejects a real PNG declared as JPEG (spoofed Content-Type)', async () => {
    const res = await upload(app(), makePng(), 'cat.jpg', 'image/jpeg');
    expect(res.status).toBe(415);
    expect(res.body.error).toContain('declared image/jpeg but the bytes are image/png');
  });

  it('rejects a real PNG with a misleading extension', async () => {
    const res = await upload(app(), makePng(), 'cat.php', 'image/png');
    expect(res.status).toBe(415);
    expect(res.body.error).toContain('extension ".php"');
  });

  it('413 when the file exceeds MAX_UPLOAD_BYTES, 400 without a file', async () => {
    const big = makePng(400, 400);
    const tooBig = await upload(app({ MAX_UPLOAD_BYTES: '1024' }), Buffer.concat([big, Buffer.alloc(2048)]), 'big.png', 'image/png');
    expect(tooBig.status).toBe(413);
    const none = await request(app()).post('/api/v1/evidence').set('Origin', ALLOWED).field('note', 'x');
    expect(none.status).toBe(400);
  });

  it('rate-limits uploads per client', async () => {
    const limited = app({}, 2);
    await upload(limited, makePng(), 'a.png', 'image/png');
    await upload(limited, makePng(), 'b.png', 'image/png');
    const third = await upload(limited, makePng(), 'c.png', 'image/png');
    expect(third.status).toBe(429);
    expect(third.headers['ratelimit-policy']).toBeDefined();
  });
});

describe('GET /api/v1/evidence/:id — serving user content safely', () => {
  it('serves the sniffed type with nosniff and a sandbox CSP', async () => {
    const a = app();
    const created = await upload(a, makePng(), 'cat.png', 'image/png');
    const res = await request(a).get(created.body.url);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain('sandbox');
    expect(res.headers['content-disposition']).toMatch(/^inline; filename="[0-9a-f-]+\.png"$/);
  });

  it('404 for unknown or malformed ids (no path traversal)', async () => {
    expect((await request(app()).get('/api/v1/evidence/00000000-0000-4000-8000-000000000000')).status).toBe(404);
    expect((await request(app()).get('/api/v1/evidence/..%2f..%2fetc%2fpasswd')).status).toBe(404);
  });
});

describe('GET /api/v1/ai/summary — token stream', () => {
  it('streams every token as an SSE event, then a done event', async () => {
    const res = await request(app()).get('/api/v1/ai/summary').buffer(true).parse((r, cb) => {
      let body = '';
      r.on('data', (c: Buffer) => (body += c.toString()));
      r.on('end', () => cb(null, body));
    });
    expect(res.headers['content-type']).toContain('text/event-stream');
    const tokens = (res.body as string).split('\n\n').filter((e) => e.startsWith('data:'));
    expect(tokens).toHaveLength(tokenize(SUMMARY_TEXT).length);
    expect(res.body).toContain('event: done');
    expect(tokenize(SUMMARY_TEXT).length).toBeGreaterThan(60);
  });
});

describe('production: serving the built client under the same headers', () => {
  it('serves index.html with the CSP and falls back to it for client routes', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'b4-dist-'));
    writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>t</title>');
    const a = app({ SERVE_CLIENT_DIR: dir });
    const home = await request(a).get('/');
    expect(home.status).toBe(200);
    expect(home.headers['content-security-policy']).toContain("script-src 'self'");
    expect((await request(a).get('/some/client/route')).text).toContain('<title>t</title>');
    expect((await request(a).get('/api/unknown')).status).toBe(404);
  });
});