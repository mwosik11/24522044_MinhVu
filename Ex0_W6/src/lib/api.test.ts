import { afterEach, describe, expect, it, vi } from 'vitest'

// api.ts reads env → mock it so tests do not need a .env file
vi.mock('../config/env', () => ({ env: { VITE_API_BASE_URL: '' } }))

import { createPost, fetchPosts } from './api'

const validPost = {
  _id: 'p1',
  authorUid: 'uid-1',
  username: 'Himass',
  caption: 'evidence',
  mediaUrl: 'https://cdn.example.com/p1.webp',
  createdAt: '2026-12-11T07:30:00.000Z',
}

afterEach(() => vi.unstubAllGlobals())

describe('createPost', () => {
  it('sends native FormData without a manual Content-Type header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(validPost), { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)

    const form = new FormData()
    form.set('caption', 'evidence')
    await createPost(form, 'token-123')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/v2/posts')
    expect(init.body).toBeInstanceOf(FormData)
    expect(init.headers).toEqual({ Authorization: 'Bearer token-123' })
  })

  it('throws when the server responds 401 (errors are not swallowed)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })))
    await expect(createPost(new FormData(), 'bad')).rejects.toThrow('HTTP 401')
  })
})

describe('fetchPosts', () => {
  it('throws when the response does not match the schema', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([{ _id: 1 }]), { status: 200 })))
    await expect(fetchPosts(new AbortController().signal)).rejects.toThrow()
  })
})