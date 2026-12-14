import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES, formatBytes, validateImageFile } from '../src/lib/imageValidation';

const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
const EXE = [0x4d, 0x5a, 0x90, 0x00];

function fileOf(bytes: number[], type: string, name = 'x', padTo = 0) {
  const body = new Uint8Array(Math.max(bytes.length, padTo));
  body.set(bytes);
  return new File([body], name, { type });
}

describe('validateImageFile', () => {
  it.each([
    [JPEG, 'image/jpeg'],
    [PNG, 'image/png'],
    [WEBP, 'image/webp'],
  ])('accepts a real %s', async (bytes, type) => {
    expect(await validateImageFile(fileOf(bytes, type))).toEqual({ ok: true, type });
  });

  it('rejects disallowed MIME types', async () => {
    const res = await validateImageFile(fileOf([0x47, 0x49, 0x46], 'image/gif'));
    expect(res.ok).toBe(false);
  });

  it('rejects an executable renamed to .jpg (magic bytes)', async () => {
    const res = await validateImageFile(fileOf(EXE, 'image/jpeg', 'evidence.jpg'));
    expect(res).toEqual({ ok: false, message: expect.stringMatching(/không khớp/) });
  });

  it('rejects files over 5MB', async () => {
    const res = await validateImageFile(fileOf(JPEG, 'image/jpeg', 'big.jpg', MAX_UPLOAD_BYTES + 1));
    expect(res).toEqual({ ok: false, message: expect.stringMatching(/5MB/) });
  });

  it('rejects empty files', async () => {
    expect((await validateImageFile(new File([], 'e.png', { type: 'image/png' }))).ok).toBe(false);
  });
});

describe('formatBytes', () => {
  it('formats human sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});