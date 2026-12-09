import mongoose from 'mongoose';

const appealSignatureSchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvidenceReel', required: true },
    // sha256 hex = 64 chars; the raw IP / voterId are never stored (privacy).
    voterHash: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Compound unique index: exactly one document per (reel, voter).
// This is the idempotency "lock" — MongoDB raises E11000 on a second signature.
appealSignatureSchema.index({ reelId: 1, voterHash: 1 }, { unique: true });

export const AppealSignature = mongoose.model('AppealSignature', appealSignatureSchema);