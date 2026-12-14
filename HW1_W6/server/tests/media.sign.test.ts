import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildTestApp, bearer, testCloudinarySigner, ALICE, CDN } from './helpers.js';
import { v2 as cloudinary } from 'cloudinary';
import { MAX_UPLOAD_BYTES } from '../src/schemas/media.js';

const sign = (app: Parameters<typeof request>[0], body: unknown) =>
  request(app).post('/api/v2/media/sign').set('Authorization', bearer()).send(body as object);

describe('POST /api/v2/media/sign — validation', () => {
  const { app } = buildTestApp();

  it.each(['image/gif', 'application/x-msdownload', 'text/html', 'image/svg+xml'])(
    'rejects MIME type %s with 400',
    async (mimeType) => {
      const res = await sign(app, { mimeType, size: 1000 });
      expect(res.status).toBe(400);
      expect(res.body.issues[0].path).toBe('mimeType');
    },
  );

  it('rejects files over 5MB with 400', async () => {
    const res = await sign(app, { mimeType: 'image/jpeg', size: MAX_UPLOAD_BYTES + 1 });
    expect(res.status).toBe(400);
    expect(res.body.issues[0].message).toMatch(/5MB/);
  });

  it('accepts exactly 5MB', async () => {
    const res = await sign(app, { mimeType: 'image/jpeg', size: MAX_UPLOAD_BYTES });
    expect(res.status).toBe(200);
  });

  it.each([0, -5, 12.5, '1000'])('rejects invalid size %j with 400', async (size) => {
    const res = await sign(app, { mimeType: 'image/png', size });
    expect(res.status).toBe(400);
  });

  it('rejects unknown keys (strict schema) with 400', async () => {
    const res = await sign(app, { mimeType: 'image/png', size: 10, key: '../../etc/passwd' });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v2/media/sign — Cloudflare R2 presigned PUT', () => {
  const { app } = buildTestApp();

  it('returns a short-lived URL bound to content-type and content-length', async () => {
    const res = await sign(app, { mimeType: 'image/webp', size: 2048 });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({ provider: 'r2', method: 'PUT', expiresIn: 120 });
    expect(res.body.headers).toEqual({ 'Content-Type': 'image/webp' });

    const url = new URL(res.body.uploadUrl);
    expect(url.host).toBe('evidence-bucket.acc123.r2.cloudflarestorage.com');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
    const signed = url.searchParams.get('X-Amz-SignedHeaders')?.split(';') ?? [];
    expect(signed).toEqual(expect.arrayContaining(['content-type', 'content-length', 'host']));
  });

  it('scopes the object key to the caller uid with an unguessable name', async () => {
    const res = await sign(app, { mimeType: 'image/png', size: 10 });
    expect(res.body.key).toMatch(new RegExp(`^evidence/${ALICE.uid}/[0-9a-f-]{36}\\.png$`));
    expect(res.body.publicUrl).toBe(`${CDN}/${res.body.key}`);
  });

  it('never returns storage secrets', async () => {
    const res = await sign(app, { mimeType: 'image/png', size: 10 });
    expect(JSON.stringify(res.body)).not.toContain('test-secret-key');
  });
});

describe('POST /api/v2/media/sign — Cloudinary signed upload', () => {
  const { app } = buildTestApp({ signer: testCloudinarySigner() });

  it('returns signed FormData fields with a valid signature', async () => {
    const res = await sign(app, { mimeType: 'image/jpeg', size: 4096 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      provider: 'cloudinary',
      method: 'POST',
      uploadUrl: 'https://api.cloudinary.com/v1_1/demo-cloud/image/upload',
      expiresIn: 3600,
    });
    const { signature, api_key, ...signedParams } = res.body.fields as Record<string, string>;
    expect(api_key).toBe('123456789');
    expect(signedParams.public_id).toMatch(new RegExp(`^evidence-feed/${ALICE.uid}/[0-9a-f-]{36}$`));
    expect(signature).toBe(cloudinary.utils.api_sign_request(signedParams, 'cloudinary-test-secret'));
    expect(JSON.stringify(res.body)).not.toContain('cloudinary-test-secret');
  });
});