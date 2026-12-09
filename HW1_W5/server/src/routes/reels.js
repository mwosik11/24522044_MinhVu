import { Router } from 'express';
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