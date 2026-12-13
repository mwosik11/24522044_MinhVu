import { describe, expect, it } from 'vitest'
import { NewPostSchema, PostSchema } from './post'

const validPost = {
  _id: '6650a1b2c3d4e5f601234567',
  authorUid: 'uid-himass',
  username: 'Himass',
  caption: 'Handcam POV round 3',
  mediaUrl: 'https://cdn.example.com/evidence/1.webp',
  createdAt: '2026-12-11T07:30:00.000Z',
}

describe('PostSchema', () => {
  it('accepts a post that matches the contract', () => {
    expect(PostSchema.safeParse(validPost).success).toBe(true)
  })

  it('rejects a post without _id (no stable key possible)', () => {
    const { _id: _omit, ...withoutId } = validPost
    expect(PostSchema.safeParse(withoutId).success).toBe(false)
  })

  it('rejects a mediaUrl that is not a URL', () => {
    expect(PostSchema.safeParse({ ...validPost, mediaUrl: 'not a url' }).success).toBe(false)
  })
})

describe('NewPostSchema', () => {
  const image = (type: string, size: number) =>
    new File([new Uint8Array(size)], 'evidence', { type })

  it('accepts a webp image under 5MB', () => {
    expect(NewPostSchema.safeParse({ caption: 'ok', image: image('image/webp', 1024) }).success).toBe(true)
  })

  it('rejects a disguised executable', () => {
    const result = NewPostSchema.safeParse({ caption: 'ok', image: image('application/x-msdownload', 10) })
    expect(result.success).toBe(false)
  })

  it('rejects an image over 5MB', () => {
    const result = NewPostSchema.safeParse({ caption: 'ok', image: image('image/png', 5 * 1024 * 1024 + 1) })
    expect(result.success).toBe(false)
  })

  it('rejects an empty file input (no image chosen)', () => {
    expect(NewPostSchema.safeParse({ caption: 'ok', image: image('', 0) }).success).toBe(false)
  })
})