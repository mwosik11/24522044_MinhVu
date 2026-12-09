import { Router } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { EvidenceReel, PLAYERS, STAGES } from '../models/EvidenceReel.js';
import { AppealSignature } from '../models/AppealSignature.js';
import { computeVoterHash, readVoterId } from '../utils/voter.js';

export const reelsRouter = Router();

// GET /api/v2/reels?player=Himass&stage=Day%201
reelsRouter.get('/', async (req, res) => {
  const filter = {};
  const { player, stage } = req.query;
  // Whitelist values → blocks NoSQL injection such as ?player[$ne]=x
  if (typeof player === 'string' && PLAYERS.includes(player)) filter.player = player;
  if (typeof stage === 'string' && STAGES.includes(stage)) filter.stage = stage;

  const reels = await EvidenceReel.find(filter).sort({ matchDay: 1, createdAt: 1 }).lean();

  // If the client sends X-Voter-Id, flag the reels this voter already endorsed
  // (keeps aria-pressed correct after a page reload).
  const voterId = readVoterId(req);
  let endorsedIds = new Set();
  if (voterId) {
    const voterHash = computeVoterHash({ ip: req.ip, voterId, salt: env.voterHashSalt });
    const ids = await AppealSignature.distinct('reelId', { voterHash });
    endorsedIds = new Set(ids.map(String));
  }

  res.json({
    items: reels.map((reel) => ({ ...reel, endorsedByMe: endorsedIds.has(String(reel._id)) })),
    total: reels.length,
  });
});

// PATCH /api/v2/reels/:id/endorse — idempotent + atomic $inc
reelsRouter.patch('/:id/endorse', async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: 'Invalid reel id' });
  }

  const voterId = readVoterId(req);
  if (!voterId) {
    return res.status(400).json({ error: 'Missing or invalid X-Voter-Id header (UUID expected)' });
  }

  const exists = await EvidenceReel.exists({ _id: id });
  if (!exists) {
    return res.status(404).json({ error: 'Reel not found' });
  }

  const voterHash = computeVoterHash({ ip: req.ip, voterId, salt: env.voterHashSalt });

  // Step 1 — Insert the signature. The unique index decides the single "winner" under concurrency.
  try {
    await AppealSignature.create({ reelId: id, voterHash });
  } catch (err) {
    if (err?.code === 11000) {
      // Step 3 — Conflict guard: already signed → 409 and the counter is NOT incremented.
      const current = await EvidenceReel.findById(id).select('endorsements').lean();
      return res.status(409).json({
        error: 'Already endorsed by this voter',
        code: 'ALREADY_ENDORSED',
        endorsements: current?.endorsements ?? 0,
      });
    }
    throw err; // Express 5 forwards this to errorHandler
  }

  // Step 2 — Atomic $inc. Read-modify-write (findById → ++ → save) is forbidden: it loses updates.
  const updated = await EvidenceReel.findByIdAndUpdate(
    id,
    { $inc: { endorsements: 1 } },
    { new: true, runValidators: true },
  ).lean();

  return res.status(200).json({ ...updated, endorsedByMe: true });
});

