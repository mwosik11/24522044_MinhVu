// SIMULATED handcam telemetry for the lab (isSimulated: true) — not real evidence.
// Deterministic pseudo-random generator → every `npm run seed` produces identical data.
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

// fpsJitter: how far fps wanders from fpsCenter; dropRate: chance of a frame-drop spike per sample
const CLIPS = [
  { title: 'Himass — handcam POV, zone 4', player: 'Himass', stage: 'Day 1', zone: 'AS', recordedAt: '2026-08-19T14:05:00+07:00', fpsCenter: 60, fpsJitter: 0.3, dropRate: 0, recoil: 14.2, sync: 2 },
  { title: 'Himass — M416 spray control', player: 'Himass', stage: 'Day 1', zone: 'KR', recordedAt: '2026-08-19T15:40:00+07:00', fpsCenter: 59.9, fpsJitter: 0.4, dropRate: 0.02, recoil: 13.9, sync: 4 },
  { title: 'Himass — Miramar rotation', player: 'Himass', stage: 'Day 2', zone: 'AS', recordedAt: '2026-08-20T16:10:00+07:00', fpsCenter: 58.2, fpsJitter: 1.2, dropRate: 0.08, recoil: 14.6, sync: 14 },
  { title: 'Himass — late circle, handcam + monitor', player: 'Himass', stage: 'Day 3', zone: 'SEA', recordedAt: '2026-08-21T17:30:00+07:00', fpsCenter: 54.5, fpsJitter: 2.5, dropRate: 0.15, recoil: 15.1, sync: 30 },
  { title: 'TanVuu — handcam POV, Pochinki hot drop', player: 'TanVuu', stage: 'Day 1', zone: 'AS', recordedAt: '2026-08-19T14:20:00+07:00', fpsCenter: 60, fpsJitter: 0.25, dropRate: 0, recoil: 14.0, sync: 1 },
  { title: 'TanVuu — Beryl recoil pattern', player: 'TanVuu', stage: 'Day 2', zone: 'KR', recordedAt: '2026-08-20T15:00:00+07:00', fpsCenter: 59.8, fpsJitter: 0.5, dropRate: 0.03, recoil: 13.5, sync: 6 },
  { title: 'TanVuu — Erangel vehicle push', player: 'TanVuu', stage: 'Day 2', zone: 'SEA', recordedAt: '2026-08-20T17:45:00+07:00', fpsCenter: 56.4, fpsJitter: 1.8, dropRate: 0.1, recoil: 14.8, sync: 20 },
  { title: 'TanVuu — final zone clutch', player: 'TanVuu', stage: 'Day 3', zone: 'AS', recordedAt: '2026-08-21T18:15:00+07:00', fpsCenter: 60, fpsJitter: 0.3, dropRate: 0.01, recoil: 14.1, sync: 2 },
];

const DURATION_SEC = 60;

function buildFrames(clip, seed) {
  const rand = mulberry32(seed);
  return Array.from({ length: DURATION_SEC }, (_, t) => {
    const drop = rand() < clip.dropRate ? 8 + rand() * 10 : 0;
    const fps = Math.min(60.6, clip.fpsCenter + (rand() - 0.5) * 2 * clip.fpsJitter - drop);
    return {
      t,
      fps: round(Math.max(20, fps)),
      recoilDeg: round(clip.recoil + (rand() - 0.5) * 1.2),
      syncOffsetMs: round(clip.sync + (rand() - 0.5) * clip.sync, 1),
    };
  });
}

export const seedReels = CLIPS.map(({ fpsCenter, fpsJitter, dropRate, recoil, sync, ...clip }, index) => ({
  ...clip,
  recordedAt: new Date(clip.recordedAt),
  durationSec: DURATION_SEC,
  tournament: 'PUBG Asia Stars 2026',
  isSimulated: true,
  frames: buildFrames({ fpsCenter, fpsJitter, dropRate, recoil, sync }, 1000 + index),
}));