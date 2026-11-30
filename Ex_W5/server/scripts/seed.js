// [LAB5][Ex 1.2] Seed dữ liệu reels mẫu (video CC0 của MDN làm placeholder cho handcam)
import mongoose from 'mongoose';
import { EvidenceReel } from '../src/models/EvidenceReel.js';

const VIDEOS = [
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/friday.mp4',
];

const reels = [
  { title: 'Handcam POV — Spray control M416', player: 'Himass', stage: 'PVS Phase 1', fps: 60, verticalRecoilDeg: 13.8, syncOffsetMs: 0 },
  { title: 'Handcam POV — Beryl tap-fire', player: 'TanVuu', stage: 'PVS Finals', fps: 59.6, verticalRecoilDeg: 14.2, syncOffsetMs: 4 },
  { title: 'Handcam POV — Mini14 long range', player: 'Himass', stage: 'PGS Qualifier', fps: 58.2, verticalRecoilDeg: 9.1, syncOffsetMs: 12 },
  { title: 'Handcam POV — Close-range ACE32', player: 'TanVuu', stage: 'PVS Phase 1', fps: 60, verticalRecoilDeg: 15.4, syncOffsetMs: 0 },
].map((reel, i) => ({ ...reel, videoUrl: VIDEOS[i % VIDEOS.length] }));

if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI missing');
await mongoose.connect(process.env.MONGODB_URI);
await EvidenceReel.deleteMany({});
const docs = await EvidenceReel.insertMany(reels);
console.log(`[seed] inserted ${docs.length} reels`);
await mongoose.disconnect();