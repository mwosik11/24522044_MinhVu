import mongoose from 'mongoose';

export const PLAYERS = Object.freeze(['Himass', 'TanVuu']);
export const STAGES = Object.freeze(['Day 1', 'Day 2', 'Day 3']);
export const ZONES = Object.freeze(['AS', 'KR', 'SEA']);

// One telemetry sample per second of handcam footage (SIMULATED data for the lab).
const frameSampleSchema = new mongoose.Schema(
  {
    t: { type: Number, required: true, min: 0 }, // seconds from clip start
    fps: { type: Number, required: true, min: 0, max: 360 },
    recoilDeg: { type: Number, required: true, min: 0, max: 90 },
    syncOffsetMs: { type: Number, required: true, min: -5000, max: 5000 },
  },
  { _id: false },
);

const evidenceReelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    player: { type: String, required: true, enum: PLAYERS },
    stage: { type: String, required: true, enum: STAGES },
    zone: { type: String, required: true, enum: ZONES },
    tournament: { type: String, required: true, trim: true, default: 'PUBG Asia Stars 2026' },
    recordedAt: { type: Date, required: true }, // when the handcam clip was recorded
    durationSec: { type: Number, required: true, min: 1 },
    isSimulated: { type: Boolean, default: true },
    // Heavy array: excluded from list queries, only returned by the telemetry endpoint.
    frames: { type: [frameSampleSchema], select: false, default: [] },
  },
  { timestamps: true },
);

evidenceReelSchema.index({ player: 1, stage: 1 });
evidenceReelSchema.index({ recordedAt: 1 });

export const EvidenceReel = mongoose.model('EvidenceReel', evidenceReelSchema);