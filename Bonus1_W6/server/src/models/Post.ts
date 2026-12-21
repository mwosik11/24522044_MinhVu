import { Schema, model, models } from 'mongoose';

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true, trim: true },
    clientRequestId: { type: String, required: true, trim: true },
    requestHash: { type: String, required: true },
    caption: { type: String, required: true, trim: true, maxlength: 500 },
    mediaUrl: { type: String, default: null },
  },
  { timestamps: true, versionKey: false },
);

/**
 * The compound unique index is the final concurrency barrier. A read-before-write
 * check alone is not sufficient because two requests can pass it concurrently.
 */
postSchema.index({ authorUid: 1, clientRequestId: 1 }, { unique: true, name: 'uniq_author_request' });
postSchema.index({ createdAt: -1 });

export const PostModel = models.Post ?? model('Post', postSchema);
