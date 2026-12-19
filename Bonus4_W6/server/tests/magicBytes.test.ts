import { describe, expect, it } from 'vitest';
import { extensionOf, sniffImage } from '../src/security/magicBytes.js';
import { JPEG_32x24, makePng, SPOOFS, WEBP_LOSSLESS_32x24, WEBP_LOSSY_32x24 } from './fixtures.js';

describe('sniffImage — accepts real images and reads their dimensions', () => {
  it.each([
    ['PNG', makePng(64, 48), 'image/png', 64, 48],
    ['JPEG', JPEG_32x24, 'image/jpeg', 32, 24],
    ['WebP lossy (VP8)', WEBP_LOSSY_32x24, 'image/webp', 32, 24],
    ['WebP lossless (VP8L)', WEBP_LOSSLESS_32x24, 'image/webp', 32, 24],
  ])('%s', (_name, buf, type, width, height) => {
    expect(sniffImage(buf)).toEqual({ ok: true, type, width, height });
  });

  it('tolerates zero padding after the JPEG EOI marker', () => {
    expect(sniffImage(Buffer.concat([JPEG_32x24, Buffer.alloc(8)]))).toMatchObject({ ok: true, type: 'image/jpeg' });
  });

  it('checks the PNG signature bytes 89 50 4E 47 and the JPEG bytes FF D8 FF', () => {
    expect([...makePng().subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect([...JPEG_32x24.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
  });
});

describe('sniffImage — rejects spoofed and dangerous content', () => {
  it.each([
    ['HTML renamed to .png', SPOOFS.htmlAsPng, /markup\/script/],
    ['PHP web shell renamed to .jpg', SPOOFS.phpAsJpeg, /markup\/script/],
    ['SVG with script', SPOOFS.svgWithScript, /markup\/script/],
    ['Windows executable', SPOOFS.windowsExe, /Windows executable/],
    ['PDF', SPOOFS.pdf, /PDF/],
    ['PNG + appended HTML (polyglot)', SPOOFS.pngPolyglot, /after PNG IEND/],
    ['JPEG + appended ZIP', SPOOFS.jpegWithZip, /EOI/],
    ['truncated PNG', SPOOFS.truncatedPng, /runs past the end|without IEND/],
    ['random bytes', SPOOFS.random, /Unknown file signature/],
    ['tiny file', Buffer.from([0xff, 0xd8, 0xff]), /too small/],
  ])('%s', (_name, buf, reason) => {
    const result = sniffImage(buf);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(reason);
  });

  it('rejects a WebP whose RIFF size lies about the file length', () => {
    const forged = Buffer.from(WEBP_LOSSY_32x24);
    forged.writeUInt32LE(forged.readUInt32LE(4) + 100, 4);
    expect(sniffImage(forged)).toMatchObject({ ok: false, reason: expect.stringMatching(/RIFF size/) });
  });

  it('rejects a GIF (only JPEG, PNG, WebP are allowed)', () => {
    expect(sniffImage(Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(40)]))).toMatchObject({ ok: false });
  });
});

describe('extensionOf', () => {
  it('reads the last extension, lower-cased', () => {
    expect(extensionOf('Evidence.JPG')).toBe('jpg');
    expect(extensionOf('shell.php.png')).toBe('png');
    expect(extensionOf('no-extension')).toBe('');
  });
});