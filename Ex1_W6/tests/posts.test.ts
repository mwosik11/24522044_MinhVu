import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../src/app.js'
import { CDN, createTestDeps } from './helpers.js'

let deps: ReturnType<typeof createTestDeps>
let app: ReturnType<typeof createApp>

const OWN_KEY = 'evidence/uid-himass/11111111-1111-4111-8111-111111111111.png'

beforeEach(() => {
  deps = createTestDeps()
  app = createApp(deps)
  deps.storage.objects.set(OWN_KEY, 'image/png') // simulate a finished direct upload
})

const createPost = (body: object, token = 'token-himass') =>
  request(app).post('/api/v2/posts').set('Authorization', `Bearer ${token}`).send(body)

describe('POST /api/v2/posts', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).post('/api/v2/posts').send({ caption: 'x', mediaUrl: `${CDN}/${OWN_KEY}` })
    expect(res.status).toBe(401)
  })

  it('creates a post and takes identity from the token, not the body', async () => {
    const res = await createPost({
      caption: '  Handcam POV round 3  ',
      mediaUrl: `${CDN}/${OWN_KEY}`,
      authorUid: 'uid-tanvuu',
      username: 'Impostor',
    })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      authorUid: 'uid-himass',
      username: 'Himass',
      caption: 'Handcam POV round 3',
      mediaUrl: `${CDN}/${OWN_KEY}`,
    })
  })

  it('rejects a mediaUrl hosted outside our CDN', async () => {
    const res = await createPost({ caption: 'x', mediaUrl: 'https://evil.example.com/a.png' })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('FOREIGN_MEDIA_URL')
  })

  it("rejects another user's upload", async () => {
    const res = await createPost({ caption: 'x', mediaUrl: `${CDN}/${OWN_KEY}` }, 'token-tanvuu')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('FOREIGN_MEDIA_URL')
  })

  it('rejects a URL whose object was never uploaded', async () => {
    const res = await createPost({ caption: 'x', mediaUrl: `${CDN}/evidence/uid-himass/missing.png` })
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('UPLOAD_NOT_FOUND')
  })

  it('rejects an empty caption and a non-https URL', async () => {
    const res = await createPost({ caption: '   ', mediaUrl: `http://cdn.test/${OWN_KEY}` })
    expect(res.status).toBe(400)
    expect(Object.keys(res.body.error.details).sort()).toEqual(['caption', 'mediaUrl'])
  })
})

describe('GET /api/v2/posts', () => {
  it('is public and returns newest posts first', async () => {
    await createPost({ caption: 'first', mediaUrl: `${CDN}/${OWN_KEY}` })
    await createPost({ caption: 'second', mediaUrl: `${CDN}/${OWN_KEY}` })

    const res = await request(app).get('/api/v2/posts')
    expect(res.status).toBe(200)
    expect(res.body.map((p: { caption: string }) => p.caption)).toEqual(['second', 'first'])
  })

  it('caps the limit query at 50', async () => {
    const res = await request(app).get('/api/v2/posts?limit=500')
    expect(res.status).toBe(400)
  })
})