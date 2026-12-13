import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { MAX_IMAGE_BYTES } from '../src/lib/imageSignature.js'
import { createTestDeps } from './helpers.js'

const app = createApp(createTestDeps())
const sign = () => request(app).post('/api/v2/media/sign')

describe('POST /api/v2/media/sign', () => {
  it('returns 401 without a Bearer token', async () => {
    const res = await sign().send({ mimeType: 'image/png', size: 1000 })
    expect(res.status).toBe(401)
  })

  it('returns 401 with a forged token', async () => {
    const res = await sign().set('Authorization', 'Bearer forged').send({ mimeType: 'image/png', size: 1000 })
    expect(res.status).toBe(401)
  })

  it('returns 400 for a disallowed MIME type', async () => {
    const res = await sign()
      .set('Authorization', 'Bearer token-himass')
      .send({ mimeType: 'application/x-msdownload', size: 1000 })
    expect(res.status).toBe(400)
    expect(res.body.error.details.mimeType).toBeDefined()
  })

  it('returns 400 for a file larger than 5MB', async () => {
    const res = await sign()
      .set('Authorization', 'Bearer token-himass')
      .send({ mimeType: 'image/png', size: MAX_IMAGE_BYTES + 1 })
    expect(res.status).toBe(400)
    expect(res.body.error.details.size).toEqual(['File exceeds the 5MB limit'])
  })

  it('returns 400 when the body is missing', async () => {
    const res = await sign().set('Authorization', 'Bearer token-himass')
    expect(res.status).toBe(400)
  })

  it('signs a server-generated key inside the caller\'s own folder', async () => {
    const res = await sign().set('Authorization', 'Bearer token-himass').send({ mimeType: 'image/webp', size: 2048 })

    expect(res.status).toBe(200)
    expect(res.body.key).toMatch(/^evidence\/uid-himass\/[0-9a-f-]{36}\.webp$/)
    expect(res.body.publicUrl).toBe(`https://cdn.test/${res.body.key}`)
    expect(res.body.requiredHeaders).toEqual({ 'Content-Type': 'image/webp' })
  })

  it('ignores any client-supplied key or path', async () => {
    const res = await sign()
      .set('Authorization', 'Bearer token-himass')
      .send({ mimeType: 'image/png', size: 10, key: '../uid-tanvuu/overwrite.png' })
    expect(res.status).toBe(200)
    expect(res.body.key.startsWith('evidence/uid-himass/')).toBe(true)
  })
})