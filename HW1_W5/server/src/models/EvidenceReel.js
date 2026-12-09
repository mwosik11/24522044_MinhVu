import mongoose from 'mongoose';

export const PLAYERS = Object.freeze(['Himass', 'TanVuu']);
export const STAGES = Object.freeze(['Day 1', 'Day 2', 'Day 3']);
export const ZONES = Object.freeze(['AS', 'KR', 'SEA']);

const evidenceReelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    videoUrl: { type: String, required: true, trim: true },
    posterUrl: { type: String, trim: true },
    player: { type: String, required: true, enum: PLAYERS },
    stage: { type: String, required: true, enum: STAGES },
    zone: { type: String, required: true, enum: ZONES },
    tournament: { type: String, required: true, trim: true, default: 'PUBG Asia Stars 2026' },
    matchDay: { type: Date, required: true },

    // Telemetry is typed as validated Numbers — NOT Strings like the legacy slide (likes: String).
    fps: { type: Number, required: true, default: 60, min: 0, max: 360 },
    verticalRecoilDeg: { type: Number, required: true, min: 0, max: 90 },
    syncOffsetMs: { type: Number, required: true, default: 0, min: -5000, max: 5000 },

    // Telemetry in this lab is SIMULATED data, not real evidence.
    isSimulated: { type: Boolean, default: true },

    endorsements: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

evidenceReelSchema.index({ createdAt: -1, endorsements: -1 });
evidenceReelSchema.index({ player: 1, stage: 1 });

export const EvidenceReel = mongoose.model('EvidenceReel', evidenceReelSchema);