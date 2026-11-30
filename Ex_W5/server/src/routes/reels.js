// [LAB5][Ex 1.2] GET danh sách + PATCH endorse bằng $inc nguyên tử (cấm findById → ++ → save)
import { Router } from 'express';
import mongoose from 'mongoose';
import { EvidenceReel } from '../models/EvidenceReel.js';

export const reelsRouter = Router();

reelsRouter.get('/', async (req, res) => {
  const reels = await EvidenceReel.find().sort({ createdAt: -1 }).limit(50).lean();
  res.json(reels);
});

reelsRouter.patch('/:id/endorse', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid reel id' });
  }
  const updated = await EvidenceReel.findByIdAndUpdate(
    req.params.id,
    { $inc: { endorsements: 1 } },
    { new: true, runValidators: true },
  ).lean();
  if (!updated) return res.status(404).json({ error: 'Reel not found' });
  res.json(updated);
});