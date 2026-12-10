import { Router } from 'express';
import { AppealDraft } from '../models/AppealDraft.js';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { appealDraftSchema } from '../validation/appealDraft.js';
import { detectInjection, sanitizeUntrustedText } from '../services/sanitize.js';

export const appealsRouter = Router();

// GET /api/v2/appeals/drafts — latest staged drafts (for the human dashboard)
appealsRouter.get('/drafts', async (req, res) => {
  const drafts = await AppealDraft.find().sort({ createdAt: -1 }).limit(20).lean();
  res.json({ items: drafts });
});

// POST /api/v2/appeals/drafts — stage a draft (never publishes anything)
appealsRouter.post('/drafts', async (req, res) => {
  // 1) Strict schema validation — throws ZodError → 422 via errorHandler
  const input = appealDraftSchema.parse(req.body);

  // 2) Sanitize untrusted text BEFORE it touches the database
  const appealText = sanitizeUntrustedText(input.appealText, 1200);
  const supportingQuote = sanitizeUntrustedText(input.supportingQuote, 280);
  if (appealText.length < 40) {
    return res.status(422).json({ error: 'appealText is too short after sanitization' });
  }

  // 3) The referenced reel must exist and belong to the tagged player
  const reel = await EvidenceReel.findById(input.reelId).lean();
  if (!reel) return res.status(404).json({ error: 'Reel not found' });
  if (reel.player !== input.playerTag) {
    return res.status(422).json({ error: `Reel belongs to ${reel.player}, not ${input.playerTag}` });
  }

  const draft = await AppealDraft.create({
    reelId: input.reelId,
    playerTag: input.playerTag,
    appealText,
    supportingQuote,
    injectionFlags: detectInjection(appealText, supportingQuote),
    source: input.source,
    consentedAt: new Date(input.consentedAt),
  });

  return res.status(201).json(draft.toObject());
});