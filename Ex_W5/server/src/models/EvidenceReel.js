// [LAB5][Ex 1.2] Mongoose 8 schema — fixes legacy likes: String → endorsements: Number, min 0
import mongoose from 'mongoose';

const evidenceReelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    player: { type: String, required: true, enum: ['Himass', 'TanVuu'] },
    stage: { type: String, required: true, trim: true },
    videoUrl: { type: String, required: true, match: /^https:\/\// },
    fps: { type: Number, required: true, default: 60, min: 0 },
    verticalRecoilDeg: { type: Number, required: true },
    syncOffsetMs: { type: Number, default: 0 },
    endorsements: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

evidenceReelSchema.index({ createdAt: -1, endorsements: -1 });

export const EvidenceReel = mongoose.model('EvidenceReel', evidenceReelSchema);