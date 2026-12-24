import { describe, expect, it } from 'vitest';
import { createS3MediaSigner } from '../src/services/mediaSigner.js';

const signer = createS3MediaSigner({
  endpoint: 'https://account.r2.cloudflarestorage.com',
  region: 'auto',
  bucket: 'pulse-media',
  accessKeyId: 'TESTKEYID',
  secretAccessKey: 'test-secret-not-real'
});

describe('R2 presigned PUT', () => {
  it('signs content-type and content-length, path-style, with the requested expiry', async () => {
    const url = new URL(await signer.signPut({ key: 'reels/u1/clip.webm', mimeType: 'video/webm', size: 1234, expiresInSeconds: 300 }));
    expect(url.pathname).toBe('/pulse-media/reels/u1/clip.webm');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host');
  });

  it('carries no SDK default checksum (it would be the checksum of an empty body and R2 would reject the upload)', async () => {
    const url = new URL(await signer.signPut({ key: 'reels/u1/clip.mp4', mimeType: 'video/mp4', size: 99, expiresInSeconds: 60 }));
    const checksumParams = [...url.searchParams.keys()].filter((k) => k.toLowerCase().includes('checksum'));
    expect(checksumParams).toEqual([]);
  });
});
