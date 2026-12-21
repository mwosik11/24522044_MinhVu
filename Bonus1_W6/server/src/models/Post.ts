import mongoose, { Schema } from 'mongoose';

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

// Mongoose 9's ESM entry only exports `Schema`, `model` and the default instance by name, so
// `models` must be read from the default export (a named `import { models }` crashes at runtime
// under Node ESM even though TypeScript accepts it).
export const PostModel = mongoose.models.Post ?? mongoose.model('Post', postSchema);
