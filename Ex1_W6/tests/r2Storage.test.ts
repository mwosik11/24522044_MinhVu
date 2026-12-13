import { describe, expect, it } from 'vitest'
import { createR2Storage } from '../src/lib/r2Storage.js'

// Signing is pure cryptography: no network call happens, so fake credentials are fine.
const storage = createR2Storage({
  accountId: 'test-account',
  accessKeyId: 'test-access-key',
  secretAccessKey: 'test-secret-key',
  bucket: 'lab6-evidence',
  publicBaseUrl: 'https://pub-test.r2.dev',
  uploadTtlSeconds: 120,
})

describe('createR2Storage.signUpload', () => {
  it('creates a short-lived URL bound to content-type and content-length', async () => {
    const signed = await storage.signUpload({
      key: 'evidence/uid-himass/abc.webp',
      contentType: 'image/webp',
      contentLength: 2048,
    })
    const url = new URL(signed.uploadUrl)

    expect(url.host).toBe('test-account.r2.cloudflarestorage.com')
    expect(url.pathname).toBe('/lab6-evidence/evidence/uid-himass/abc.webp')
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120')
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host')
    expect(url.searchParams.has('x-amz-checksum-crc32')).toBe(false)
    expect(signed.publicUrl).toBe('https://pub-test.r2.dev/evidence/uid-himass/abc.webp')
    expect(signed.requiredHeaders).toEqual({ 'Content-Type': 'image/webp' })
  })

  it('never exposes the secret key in the signed URL', async () => {
    const signed = await storage.signUpload({ key: 'k.png', contentType: 'image/png', contentLength: 1 })
    expect(signed.uploadUrl).not.toContain('test-secret-key')
  })
})

describe('createR2Storage.keyFromPublicUrl', () => {
  it('extracts the key from our own CDN URL', () => {
    expect(storage.keyFromPublicUrl('https://pub-test.r2.dev/evidence/u/x.png')).toBe('evidence/u/x.png')
  })

  it('returns null for any other host', () => {
    expect(storage.keyFromPublicUrl('https://evil.example.com/evidence/u/x.png')).toBeNull()
    expect(storage.keyFromPublicUrl('https://pub-test.r2.dev.evil.com/x.png')).toBeNull()
  })
})