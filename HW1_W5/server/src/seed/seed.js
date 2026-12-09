import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDb } from '../config/db.js';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { AppealSignature } from '../models/AppealSignature.js';
import { seedReels } from './reels.data.js';

try {
  await connectDb(env.mongoUri);
  await Promise.all([EvidenceReel.deleteMany({}), AppealSignature.deleteMany({})]);
  // syncIndexes: rebuild indexes from the schema (including the unique { reelId, voterHash }).
  await Promise.all([EvidenceReel.syncIndexes(), AppealSignature.syncIndexes()]);
  const docs = await EvidenceReel.insertMany(seedReels);
  console.info(`[seed] inserted ${docs.length} evidence reels`);
} catch (err) {
  console.error('[seed] failed:', err);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}