import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDb } from '../config/db.js';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { AppealDraft } from '../models/AppealDraft.js';
import { seedReels } from './reels.data.js';

try {
  await connectDb(env.mongoUri);
  await Promise.all([EvidenceReel.deleteMany({}), AppealDraft.deleteMany({})]);
  await Promise.all([EvidenceReel.syncIndexes(), AppealDraft.syncIndexes()]);
  const docs = await EvidenceReel.insertMany(seedReels);
  console.info(`[seed] inserted ${docs.length} evidence reels (${seedReels[0].frames.length} samples each)`);
} catch (err) {
  console.error('[seed] failed:', err);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}