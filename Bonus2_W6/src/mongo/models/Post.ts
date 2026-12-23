import { Schema, model, type InferSchemaType } from 'mongoose';

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true },
    username: { type: String, required: true, trim: true, maxlength: 80 },
    caption: { type: String, required: true, trim: true, maxlength: 2_000 },
    mediaUrl: { type: String, required: true, maxlength: 2_048 },
    clientRequestId: { type: String, required: true, maxlength: 64 }
  },
  { collection: 'posts', timestamps: true, versionKey: false, strict: 'throw' }
);
postSchema.index({ createdAt: -1 });
postSchema.index({ authorUid: 1, createdAt: -1 });
// Deduplicates client retries: the same author cannot create two posts with one clientRequestId.
postSchema.index({ authorUid: 1, clientRequestId: 1 }, { unique: true });

export type PostRecord = InferSchemaType<typeof postSchema>;
export const Post = model('Post', postSchema);
