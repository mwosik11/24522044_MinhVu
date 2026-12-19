import { describe, expect, it } from 'vitest';
import { detectSignature, precheck } from '../src/lib/clientSniff';

const bytes = (...b: number[]): Uint8Array<ArrayBuffer> => new Uint8Array([...b, ...new Array<number>(16).fill(0)]);
const file = (data: Uint8Array<ArrayBuffer> | string, name: string, type: string) => new File([data], name, { type });

describe('client-side signature pre-check', () => {
  it('recognises PNG, JPEG and WebP by their first bytes', () => {
    expect(detectSignature(bytes(0x89, 0x50, 0x4e, 0x47))).toBe('image/png');
    expect(detectSignature(bytes(0xff, 0xd8, 0xff))).toBe('image/jpeg');
    expect(detectSignature(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('image/webp');
    expect(detectSignature(new TextEncoder().encode('<!doctype html>'))).toBeNull();
  });

  it('flags HTML renamed to .png, type/content mismatch, empty and oversized files', async () => {
    expect(await precheck(file('<html><script>alert(1)</script></html>', 'cat.png', 'image/png'))).toMatch(/không phải ảnh/);
    expect(await precheck(file(bytes(0x89, 0x50, 0x4e, 0x47), 'cat.jpg', 'image/jpeg'))).toMatch(/khai báo là image\/jpeg/);
    expect(await precheck(file('', 'empty.png', 'image/png'))).toBe('Tệp rỗng.');
    expect(await precheck(file(new Uint8Array(5 * 1024 * 1024 + 1), 'big.png', 'image/png'))).toMatch(/5 MB/);
    expect(await precheck(file(bytes(0x89, 0x50, 0x4e, 0x47), 'ok.png', 'image/png'))).toBeNull();
  });
});