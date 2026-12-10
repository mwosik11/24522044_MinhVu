import mongoose from 'mongoose';
import { PLAYERS } from './EvidenceReel.js';

// A STAGED (not published) community appeal. Created only after a human approved it in the consent gate.
const appealDraftSchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvidenceReel', required: true },
    playerTag: { type: String, required: true, enum: PLAYERS },
    appealText: { type: String, required: true, maxlength: 1200 },
    supportingQuote: { type: String, maxlength: 280, default: '' },
    // Heuristic prompt-injection markers found in the (untrusted) input — kept for human review.
    injectionFlags: { type: [String], default: [] },
    source: { type: String, required: true, enum: ['agent', 'human'] },
    status: { type: String, required: true, enum: ['staged'], default: 'staged' },
    consentedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

appealDraftSchema.index({ createdAt: -1 });

export const AppealDraft = mongoose.model('AppealDraft', appealDraftSchema);