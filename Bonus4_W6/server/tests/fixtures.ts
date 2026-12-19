import { deflateSync } from 'node:zlib';

/**
 * Test images, generated in code so the repository holds no binary fixtures.
 * JPEG/WebP were encoded with Pillow (32×24, red with a white frame) and inlined as base64.
 */
export const JPEG_32x24 = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxO' +
  'UlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09P' +
  'T09PT09PT0//wAARCAAYACADASIAAhEBAxEB/8QAFwABAQEBAAAAAAAAAAAAAAAAAAMFBP/EACcQAAIABQAKAwAAAAAAAAAAAAEE' +
  'AAMFERICExQVITFWoaTRNoSy/8QAGAEBAAMBAAAAAAAAAAAAAAAAAAECBAb/xAAeEQEAAgIBBQAAAAAAAAAAAAABAAIhYQMREiJR' +
  'wf/aAAwDAQACEQMRAD8A46RSl31XGm3tkkq4ZaWqMy+RIHAG/Md4vuyg9SeDM9wpXxWvfX/ZjDjHgDE6ULXtbyTo69GpubsoPUng' +
  'zPcQq9KXQVTaUe2uS1njpaoy7YkA8Cb8z2jKjcqvxWg/Y/YhhHEJalq+S9XXp1IUiqroKuKto7XJawy0daZdsSSOIF+Z7RfedB6b' +
  '86Z6hCI7mXeGqrnO0+xvOg9N+dM9RCr1Vd9VNVRHZJKueOjrTMvkQTxIvzHeEIdzBw1Ec42v2f/Z',
  'base64',
);

export const WEBP_LOSSY_32x24 = Buffer.from(
  'UklGRuIAAABXRUJQVlA4INYAAABwBgCdASogABgAPrVUpE0nJKOiKAgA4BaJbACdMspzRJBdgH6q8Bj+1XpGANoANgPfQzJbAdya' +
  'P4SJVHAA/tihfyaED++T9QiTqfodWr2uzrgoD1BNg0NQm/+Cwr63hc/8VXuzP5N/uxsvfqb93j39WOz1bzG/Uy8W8lIQJkvtw0QG' +
  'ywl9oaJpY+WjjHKTY0jFfXM/+v/4H+u/Hdrv/tzCTwGD6U4DzJq/MZi1QsdT+daWpvgiIgs/0cmf4IRJy66JQewCEyflPvwJ1h/r' +
  'pkwWzlc/QAAA',
  'base64',
);

export const WEBP_LOSSLESS_32x24 = Buffer.from(
  'UklGRjwAAABXRUJQVlA4TC8AAAAvH8AFAA/wjv/r/r/jf/7jAQohSXLW4PypTiUBpM9PENH/CYhjAmTgCP+LABniGAA=',
  'base64',
);

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = (CRC_TABLE[(c ^ byte) & 0xff] as number) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** A real, decodable RGB PNG of the given size (solid colour). */
export function makePng(width = 4, height = 3, rgb: [number, number, number] = [185, 28, 28]): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.writeUInt8(8, 8); // bit depth
  ihdr.writeUInt8(2, 9); // colour type RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: width }, () => rgb).flat())]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Classic attack payloads disguised as images. */
export const SPOOFS = {
  htmlAsPng: Buffer.from('<!DOCTYPE html><html><script>alert(document.cookie)</script></html>'.padEnd(64, ' ')),
  phpAsJpeg: Buffer.from('<?php system($_GET["cmd"]); ?>'.padEnd(64, ' ')),
  svgWithScript: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
  windowsExe: Buffer.concat([Buffer.from('MZ'), Buffer.alloc(126, 0x90)]),
  pdf: Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(64, 0x20)]),
  /** PNG header followed by an HTML payload ("polyglot"): valid start, extra bytes after IEND */
  pngPolyglot: Buffer.concat([makePng(), Buffer.from('<script>alert(1)</script>')]),
  /** JPEG with a ZIP archive glued after EOI (classic GIFAR/JPEG+ZIP trick) */
  jpegWithZip: Buffer.concat([JPEG_32x24, Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(40, 0x41)]),
  truncatedPng: makePng().subarray(0, 40),
  random: Buffer.from(Array.from({ length: 64 }, (_, i) => (i * 37) % 256)),
};