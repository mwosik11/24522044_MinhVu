import { describe, expect, it } from 'vitest';
import { createS3MediaSigner } from '../src/services/mediaSigner.js';

describe('S3/R2 presigned PUT', () => {
  const signer = createS3MediaSigner({
    endpoint: 'https://acct.r2.cloudflarestorage.com',
    region: 'auto',
    bucket: 'evidence',
    accessKeyId: 'AKIDEXAMPLE',
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY'
  });

  it('signs Content-Type and Content-Length and expires quickly', async () => {
    const url = new URL(await signer.signPut({ key: 'uploads/u/1.png', mimeType: 'image/png', size: 1234, expiresInSeconds: 120 }));
    expect(url.origin + url.pathname).toBe('https://acct.r2.cloudflarestorage.com/evidence/uploads/u/1.png');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
    const signedHeaders = url.searchParams.get('X-Amz-SignedHeaders')!.split(';');
    expect(signedHeaders).toEqual(expect.arrayContaining(['content-length', 'content-type', 'host']));
  });
  it('never puts the secret key in the URL', async () => {
    const url = await signer.signPut({ key: 'k', mimeType: 'image/png', size: 1, expiresInSeconds: 60 });
    expect(url).not.toContain('wJalrXUtnFEMI');
    expect(url).not.toContain(encodeURIComponent('wJalrXUtnFEMI/K7MDENG'));
  });
});
