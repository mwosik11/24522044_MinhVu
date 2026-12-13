import { describe, expect, it } from 'vitest'
import type { Post } from '../../schemas/post'
import { feedReducer, initialFeedState, upsertById, type FeedState } from './feedReducer'

const makePost = (id: string, caption = `post ${id}`): Post => ({
  _id: id,
  authorUid: 'uid-1',
  username: 'TanVuu',
  caption,
  mediaUrl: `https://cdn.example.com/${id}.webp`,
  createdAt: '2026-12-11T07:30:00.000Z',
})

describe('upsertById', () => {
  it('prepends a new post', () => {
    const result = upsertById([makePost('a')], makePost('b'))
    expect(result.map((p) => p._id)).toEqual(['b', 'a'])
  })

  it('does not duplicate when the same _id arrives twice', () => {
    const once = upsertById([], makePost('a'))
    const twice = upsertById(once, makePost('a'))
    expect(twice).toHaveLength(1)
  })

  it('returns the SAME reference for the identical object (no re-render)', () => {
    const post = makePost('a')
    const list = [post]
    expect(upsertById(list, post)).toBe(list)
  })

  it('replaces an updated post in place', () => {
    const result = upsertById([makePost('a'), makePost('b')], makePost('b', 'edited'))
    expect(result.map((p) => p.caption)).toEqual(['post a', 'edited'])
  })
})

describe('feedReducer', () => {
  it('FETCH_SUCCESS keeps realtime posts that arrived before the fetch resolved', () => {
    const afterLive = feedReducer(initialFeedState, { type: 'POST_UPSERTED', post: makePost('live') })
    const ready = feedReducer(afterLive, { type: 'FETCH_SUCCESS', posts: [makePost('old')] })
    expect(ready.status).toBe('ready')
    expect(ready.posts.map((p) => p._id)).toEqual(['live', 'old'])
  })

  it('FETCH_SUCCESS does not duplicate a post present in both sources', () => {
    const afterLive = feedReducer(initialFeedState, { type: 'POST_UPSERTED', post: makePost('x') })
    const ready = feedReducer(afterLive, { type: 'FETCH_SUCCESS', posts: [makePost('x')] })
    expect(ready.posts).toHaveLength(1)
  })

  it('FETCH_ERROR keeps the posts already on screen', () => {
    const ready: FeedState = { status: 'ready', posts: [makePost('a')] }
    const failed = feedReducer(ready, { type: 'FETCH_ERROR', error: 'HTTP 500' })
    expect(failed).toEqual({ status: 'error', posts: [makePost('a')], error: 'HTTP 500' })
  })
})