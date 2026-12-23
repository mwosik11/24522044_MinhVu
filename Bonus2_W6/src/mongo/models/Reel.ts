import { Schema, model, type InferSchemaType } from 'mongoose';

const reelSchema = new Schema(
  {
    authorUid: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    videoUrl: { type: String, required: true, maxlength: 2_048 },
    fps: { type: Number, required: true, min: 1, max: 240 },
    verticalRecoilDeg: { type: Number, required: true, min: -180, max: 180 },
    endorsements: { type: Number, default: 0, min: 0 },
    clientRequestId: { type: String, required: true, maxlength: 64 }
  },
  { collection: 'reels', timestamps: true, versionKey: false, strict: 'throw' }
);
reelSchema.index({ createdAt: -1 });
reelSchema.index({ authorUid: 1, clientRequestId: 1 }, { unique: true });

export type ReelRecord = InferSchemaType<typeof reelSchema>;
export const Reel = model('Reel', reelSchema);
