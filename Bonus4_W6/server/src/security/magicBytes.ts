/**
 * Magic-byte sniffing for uploaded images.
 *
 * The browser-supplied `file.mimetype` and file name are attacker-controlled: renaming
 * `payload.html` to `cat.png` and setting `Content-Type: image/png` costs nothing. The only
 * trustworthy evidence is the bytes themselves, so every upload is classified from its
 * signature and structure, and anything that does not parse as a real image is rejected.
 */

export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';

export const IMAGE_EXTENSIONS: Record<ImageType, readonly string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

/** Signatures of formats that are never acceptable as "images" here (for clear error messages). */
const DANGEROUS: Array<{ name: string; bytes: number[] }> = [
  { name: 'Windows executable (MZ)', bytes: [0x4d, 0x5a] },
  { name: 'ELF executable', bytes: [0x7f, 0x45, 0x4c, 0x46] },
  { name: 'PDF document', bytes: [0x25, 0x50, 0x44, 0x46] },
  { name: 'ZIP archive', bytes: [0x50, 0x4b, 0x03, 0x04] },
  { name: 'GIF image (not accepted)', bytes: [0x47, 0x49, 0x46, 0x38] },
];

const TEXT_MARKERS = ['<?php', '<script', '<html', '<svg', '<!doctype', '<?xml'];

export type SniffResult =
  | { ok: true; type: ImageType; width: number; height: number }
  | { ok: false; reason: string };

const startsWith = (buf: Uint8Array, bytes: readonly number[], offset = 0) =>
  buf.length >= offset + bytes.length && bytes.every((b, i) => buf[offset + i] === b);

const ascii = (buf: Uint8Array, start: number, end: number) => String.fromCharCode(...buf.subarray(start, end));

const u32be = (buf: Uint8Array, at: number) => ((buf[at] ?? 0) * 2 ** 24 + ((buf[at + 1] ?? 0) << 16) + ((buf[at + 2] ?? 0) << 8) + (buf[at + 3] ?? 0));
const u16be = (buf: Uint8Array, at: number) => ((buf[at] ?? 0) << 8) | (buf[at + 1] ?? 0);
const u32le = (buf: Uint8Array, at: number) => ((buf[at] ?? 0) | ((buf[at + 1] ?? 0) << 8) | ((buf[at + 2] ?? 0) << 16)) + (buf[at + 3] ?? 0) * 2 ** 24;
const u24le = (buf: Uint8Array, at: number) => (buf[at] ?? 0) | ((buf[at + 1] ?? 0) << 8) | ((buf[at + 2] ?? 0) << 16);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** PNG: signature, IHDR first, chunks well-formed, nothing after IEND (no appended payload). */
function sniffPng(buf: Uint8Array): SniffResult {
  if (ascii(buf, 12, 16) !== 'IHDR') return { ok: false, reason: 'PNG without IHDR as first chunk' };
  const width = u32be(buf, 16);
  const height = u32be(buf, 20);
  let at = 8;
  while (at + 12 <= buf.length) {
    const length = u32be(buf, at);
    const type = ascii(buf, at + 4, at + 8);
    const next = at + 12 + length;
    if (next > buf.length) return { ok: false, reason: `PNG chunk ${type} runs past the end of the file` };
    if (type === 'IEND') {
      if (next !== buf.length) return { ok: false, reason: `${buf.length - next} unexpected byte(s) after PNG IEND (polyglot payload)` };
      return width > 0 && height > 0 ? { ok: true, type: 'image/png', width, height } : { ok: false, reason: 'PNG with zero dimensions' };
    }
    at = next;
  }
  return { ok: false, reason: 'PNG without IEND chunk (truncated or forged)' };
}

/** JPEG: SOI, a frame header (SOFn) for dimensions, and EOI at the end (trailing zero padding tolerated). */
function sniffJpeg(buf: Uint8Array): SniffResult {
  let end = buf.length;
  while (end > 2 && buf[end - 1] === 0x00) end -= 1;
  if (buf[end - 2] !== 0xff || buf[end - 1] !== 0xd9) {
    return { ok: false, reason: 'JPEG does not end with the EOI marker FF D9 (truncated or appended payload)' };
  }
  let at = 2;
  while (at + 4 <= end) {
    if (buf[at] !== 0xff) return { ok: false, reason: 'JPEG segment marker expected' };
    const marker = buf[at + 1] ?? 0;
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      at += 2;
      continue;
    }
    const length = u16be(buf, at + 2);
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      const height = u16be(buf, at + 5);
      const width = u16be(buf, at + 7);
      return width > 0 && height > 0 ? { ok: true, type: 'image/jpeg', width, height } : { ok: false, reason: 'JPEG with zero dimensions' };
    }
    if (marker === 0xda) break; // start of scan before any frame header
    at += 2 + length;
  }
  return { ok: false, reason: 'JPEG without a frame header (SOF)' };
}

/** WebP: RIFF size must match the file, then a VP8 / VP8L / VP8X chunk with dimensions. */
function sniffWebp(buf: Uint8Array): SniffResult {
  const riffSize = u32le(buf, 4);
  if (riffSize + 8 !== buf.length) return { ok: false, reason: 'WebP RIFF size does not match the file size' };
  const chunk = ascii(buf, 12, 16);
  if (chunk === 'VP8X') {
    return { ok: true, type: 'image/webp', width: u24le(buf, 24) + 1, height: u24le(buf, 27) + 1 };
  }
  if (chunk === 'VP8L' && buf[20] === 0x2f) {
    const b0 = buf[21] ?? 0;
    const b1 = buf[22] ?? 0;
    const b2 = buf[23] ?? 0;
    const b3 = buf[24] ?? 0;
    return { ok: true, type: 'image/webp', width: 1 + (((b1 & 0x3f) << 8) | b0), height: 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)) };
  }
  if (chunk === 'VP8 ' && startsWith(buf, [0x9d, 0x01, 0x2a], 23)) {
    const width = (((buf[27] ?? 0) << 8) | (buf[26] ?? 0)) & 0x3fff;
    const height = (((buf[29] ?? 0) << 8) | (buf[28] ?? 0)) & 0x3fff;
    return { ok: true, type: 'image/webp', width, height };
  }
  return { ok: false, reason: 'WebP without a valid VP8/VP8L/VP8X chunk' };
}

export function sniffImage(buf: Uint8Array): SniffResult {
  if (buf.length < 16) return { ok: false, reason: 'File is too small to be an image' };

  for (const danger of DANGEROUS) {
    if (startsWith(buf, danger.bytes)) return { ok: false, reason: `Detected ${danger.name}` };
  }
  const head = ascii(buf, 0, Math.min(buf.length, 512)).toLowerCase().trimStart();
  const marker = TEXT_MARKERS.find((m) => head.startsWith(m));
  if (marker) return { ok: false, reason: `Detected markup/script content (${marker}…), not an image` };

  if (startsWith(buf, PNG_SIGNATURE)) return sniffPng(buf);
  if (startsWith(buf, [0xff, 0xd8, 0xff])) return sniffJpeg(buf);
  if (ascii(buf, 0, 4) === 'RIFF' && ascii(buf, 8, 12) === 'WEBP') return sniffWebp(buf);
  return { ok: false, reason: 'Unknown file signature: only JPEG, PNG and WebP are accepted' };
}

export function extensionOf(fileName: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(fileName);
  return match?.[1]?.toLowerCase() ?? '';
}