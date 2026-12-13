import { Types } from 'mongoose'
import { describe, expect, it } from 'vitest'
import { PostModel, toPostDTO } from '../src/models/Post.js'

describe('Post model', () => {
  it('rejects a document without mediaUrl (validation runs without a database)', async () => {
    const doc = new PostModel({ authorUid: 'u', username: 'Himass', caption: 'x' })
    await expect(doc.validate()).rejects.toThrow(/mediaUrl/)
  })

  it('declares a descending createdAt index for the newest-first feed', () => {
    const indexes = PostModel.schema.indexes().map(([fields]) => fields)
    expect(indexes).toContainEqual({ createdAt: -1 })
  })

  it('toPostDTO serialises ObjectId and Date into the frontend contract', () => {
    const id = new Types.ObjectId()
    const createdAt = new Date('2026-12-13T04:00:00.000Z')
    const dto = toPostDTO({
      _id: id,
      authorUid: 'u',
      username: 'Himass',
      caption: 'x',
      mediaUrl: 'https://cdn.test/a.png',
      createdAt,
      updatedAt: createdAt,
    })
    expect(dto).toEqual({
      _id: id.toHexString(),
      authorUid: 'u',
      username: 'Himass',
      caption: 'x',
      mediaUrl: 'https://cdn.test/a.png',
      createdAt: '2026-12-13T04:00:00.000Z',
    })
  })
})