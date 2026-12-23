import { Schema, model, type InferSchemaType } from 'mongoose';

const streakSnapshotSchema = new Schema(
  {
    teamId: { type: String, required: true, maxlength: 64 },
    teamName: { type: String, required: true, trim: true, maxlength: 120 },
    consecutiveLosses: { type: Number, required: true, min: 0 },
    leaguePosition: { type: Number, required: true, min: 1 },
    points: { type: Number, required: true, min: 0 },
    // Natural idempotency key: one snapshot per finished match, so a re-sent result is not counted twice.
    sourceMatchId: { type: String, required: true, maxlength: 64 },
    recordedByUid: { type: String, required: true }
  },
  { collection: 'streaks', timestamps: true, versionKey: false, strict: 'throw' }
);
streakSnapshotSchema.index({ createdAt: -1 });
streakSnapshotSchema.index({ teamId: 1, createdAt: -1 });
streakSnapshotSchema.index({ sourceMatchId: 1 }, { unique: true });

export type StreakSnapshotRecord = InferSchemaType<typeof streakSnapshotSchema>;
export const StreakSnapshot = model('StreakSnapshot', streakSnapshotSchema);
