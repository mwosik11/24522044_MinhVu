import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { MAX_AVATAR_BYTES } from '../src/middleware/avatarUpload.js'
import { SAMPLE } from './fixtures.js'
import { createTestDeps } from './helpers.js'

let deps: ReturnType<typeof createTestDeps>
let app: ReturnType<typeof createApp>

beforeEach(() => {
  deps = createTestDeps()
  app = createApp(deps)
})

const upload = (bytes: Uint8Array, filename: string, contentType: string) =>
  request(app)
    .post('/api/v2/media/avatar')
    .set('Authorization', 'Bearer token-himass')
    .attach('avatar', Buffer.from(bytes), { filename, contentType })

describe('POST /api/v2/media/avatar', () => {
  it('returns 401 before touching the body when unauthenticated', async () => {
    const res = await request(app)
      .post('/api/v2/media/avatar')
      .attach('avatar', Buffer.from(SAMPLE.png), { filename: 'a.png', contentType: 'image/png' })
    expect(res.status).toBe(401)
  })

  it('stores a real PNG and returns its CDN URL', async () => {
    const res = await upload(SAMPLE.png, 'me.png', 'image/png')
    expect(res.status).toBe(201)
    expect(res.body.avatarUrl).toMatch(/^https:\/\/cdn\.test\/avatars\/uid-himass\/[0-9a-f-]{36}\.png$/)
    expect(deps.storage.objects.size).toBe(1)
  })

  it('rejects an executable disguised as a PNG (magic bytes)', async () => {
    const res = await upload(SAMPLE.exe, 'cute-cat.png', 'image/png')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('SIGNATURE_MISMATCH')
    expect(deps.storage.objects.size).toBe(0)
  })

  it('rejects a JPEG that claims to be a PNG', async () => {
    const res = await upload(SAMPLE.jpeg, 'photo.png', 'image/png')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('SIGNATURE_MISMATCH')
  })

  it('rejects a disallowed declared type in fileFilter', async () => {
    const res = await upload(SAMPLE.png, 'icon.svg', 'image/svg+xml')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE')
  })

  it('rejects files over the 2MB avatar limit', async () => {
    const big = new Uint8Array(MAX_AVATAR_BYTES + 1)
    big.set(SAMPLE.png)
    const res = await upload(big, 'big.png', 'image/png')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('LIMIT_FILE_SIZE')
  })

  it('returns 400 when no file is attached', async () => {
    const res = await request(app).post('/api/v2/media/avatar').set('Authorization', 'Bearer token-himass')
    expect(res.status).toBe(400)
  })
})