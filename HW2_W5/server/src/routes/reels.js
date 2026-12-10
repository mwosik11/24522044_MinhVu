import { Router } from 'express';
import mongoose from 'mongoose';
import { EvidenceReel, PLAYERS, STAGES } from '../models/EvidenceReel.js';
import { summarizeTelemetry } from '../services/telemetryStats.js';
import { compareBanTimeline } from '../services/banComparison.js';
import { CASE_TIMELINE } from '../data/caseTimeline.js';

export const reelsRouter = Router();

async function findReelWithFrames(req, res) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    res.status(400).json({ error: 'Invalid reel id' });
    return null;
  }
  const reel = await EvidenceReel.findById(id).select('+frames').lean();
  if (!reel) {
    res.status(404).json({ error: 'Reel not found' });
    return null;
  }
  return reel;
}

// GET /api/v2/reels?player=Himass&stage=Day%201 — list without the heavy frames array
reelsRouter.get('/', async (req, res) => {
  const filter = {};
  const { player, stage } = req.query;
  // Whitelist values → blocks NoSQL injection such as ?player[$ne]=x
  if (typeof player === 'string' && PLAYERS.includes(player)) filter.player = player;
  if (typeof stage === 'string' && STAGES.includes(stage)) filter.stage = stage;

  const reels = await EvidenceReel.find(filter).sort({ recordedAt: 1 }).lean();
  res.json({ items: reels, total: reels.length });
});

// GET /api/v2/reels/:id/telemetry — fps stability, vertical recoil and desync summary (+ raw samples)
reelsRouter.get('/:id/telemetry', async (req, res) => {
  const reel = await findReelWithFrames(req, res);
  if (!reel) return;
  const { frames, ...meta } = reel;
  res.json({
    reel: meta,
    summary: summarizeTelemetry(frames, reel.zone),
    samples: frames,
  });
});

// GET /api/v2/reels/:id/ban-comparison — official ban-log milestones vs this handcam clip
reelsRouter.get('/:id/ban-comparison', async (req, res) => {
  const reel = await findReelWithFrames(req, res);
  if (!reel) return;
  res.json(compareBanTimeline(reel, reel.frames, CASE_TIMELINE));
});