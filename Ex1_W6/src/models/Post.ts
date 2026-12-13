import { model, Schema, type InferSchemaType, type Types } from 'mongoose'
import type { NewPost, PostDTO, PostRepository } from '../types/domain.js'

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true, trim: true, maxlength: 60 },
    caption: { type: String, required: true, trim: true, maxlength: 500 },
    // Only the CDN URL is stored — never the binary (no GridFS chunks)
    mediaUrl: { type: String, required: true },
  },
  { timestamps: true },
)

// Newest-first feed query: find().sort({ createdAt: -1 })
postSchema.index({ createdAt: -1 })

export type PostRecord = InferSchemaType<typeof postSchema> & { _id: Types.ObjectId }

export const PostModel = model('Post', postSchema)

/** Maps a database record to the public JSON contract. */
export function toPostDTO(record: PostRecord): PostDTO {
  return {
    _id: record._id.toString(),
    authorUid: record.authorUid,
    username: record.username,
    caption: record.caption,
    mediaUrl: record.mediaUrl,
    createdAt: record.createdAt.toISOString(),
  }
}

/** Mongoose 9 async/await only — callback APIs were removed in Mongoose 7. */
export function createMongoPostRepository(): PostRepository {
  return {
    async listLatest(limit) {
      const records = await PostModel.find().sort({ createdAt: -1 }).limit(limit).lean<PostRecord[]>()
      return records.map(toPostDTO)
    },

    async create(input: NewPost) {
      const doc = await PostModel.create(input)
      return toPostDTO(doc.toObject())
    },
  }
}