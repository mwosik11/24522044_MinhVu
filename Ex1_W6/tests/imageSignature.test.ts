import { describe, expect, it } from 'vitest'
import { detectImageType, MAX_IMAGE_BYTES } from '../src/lib/imageSignature.js'
import { SignRequestSchema } from '../src/schemas/media.js'
import { SAMPLE } from './fixtures.js'

describe('detectImageType', () => {
  it.each([
    ['jpeg', 'image/jpeg'],
    ['png', 'image/png'],
    ['webp', 'image/webp'],
  ] as const)('detects %s by magic bytes', (sample, expected) => {
    expect(detectImageType(SAMPLE[sample])).toBe(expected)
  })

  it('rejects an executable regardless of its file name', () => {
    expect(detectImageType(SAMPLE.exe)).toBeNull()
  })

  it('rejects a RIFF container that is not WebP (e.g. WAV audio)', () => {
    const wav = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45])
    expect(detectImageType(wav)).toBeNull()
  })

  it('rejects an empty buffer', () => {
    expect(detectImageType(new Uint8Array())).toBeNull()
  })
})

describe('SignRequestSchema', () => {
  it('accepts an allowed type within the size limit', () => {
    expect(SignRequestSchema.safeParse({ mimeType: 'image/webp', size: 1024 }).success).toBe(true)
  })

  it('rejects SVG (can carry scripts)', () => {
    expect(SignRequestSchema.safeParse({ mimeType: 'image/svg+xml', size: 1024 }).success).toBe(false)
  })

  it('rejects files larger than 5MB', () => {
    expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size: MAX_IMAGE_BYTES + 1 }).success).toBe(false)
  })

  it('rejects zero, negative and fractional sizes', () => {
    for (const size of [0, -1, 10.5]) {
      expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size }).success).toBe(false)
    }
  })
})