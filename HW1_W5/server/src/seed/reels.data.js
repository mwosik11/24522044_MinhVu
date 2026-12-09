// MDN CC0 (public domain) sample video. To use your own handcam clips:
// put them in client/public/videos/ and set SEED_VIDEO_BASE=/videos in .env
const VIDEO_BASE = process.env.SEED_VIDEO_BASE;
const DEMO_VIDEO = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const video = (n) => (VIDEO_BASE ? `${VIDEO_BASE}/clip-${String(n).padStart(2, '0')}.mp4` : DEMO_VIDEO);

// The telemetry below is SIMULATED data for the lab (isSimulated: true).
// KRAFTON's actual finding was use of external information / stream-sniping, unrelated to recoil.
export const seedReels = [
  { title: 'Himass — handcam POV, zone 4', player: 'Himass', stage: 'Day 1', zone: 'AS', matchDay: '2026-08-19', fps: 60.0, verticalRecoilDeg: 14.2, syncOffsetMs: 0 },
  { title: 'Himass — M416 spray control', player: 'Himass', stage: 'Day 1', zone: 'KR', matchDay: '2026-08-19', fps: 59.6, verticalRecoilDeg: 13.9, syncOffsetMs: 4 },
  { title: 'Himass — Miramar rotation', player: 'Himass', stage: 'Day 2', zone: 'AS', matchDay: '2026-08-20', fps: 57.8, verticalRecoilDeg: 14.6, syncOffsetMs: 18 },
  { title: 'Himass — late circle, handcam + monitor', player: 'Himass', stage: 'Day 3', zone: 'SEA', matchDay: '2026-08-21', fps: 53.9, verticalRecoilDeg: 15.1, syncOffsetMs: 42 },
  { title: 'TanVuu — handcam POV, Pochinki hot drop', player: 'TanVuu', stage: 'Day 1', zone: 'AS', matchDay: '2026-08-19', fps: 60.0, verticalRecoilDeg: 14.0, syncOffsetMs: 0 },
  { title: 'TanVuu — Beryl recoil pattern', player: 'TanVuu', stage: 'Day 2', zone: 'KR', matchDay: '2026-08-20', fps: 59.4, verticalRecoilDeg: 13.5, syncOffsetMs: 6 },
  { title: 'TanVuu — Erangel vehicle push', player: 'TanVuu', stage: 'Day 2', zone: 'SEA', matchDay: '2026-08-20', fps: 56.2, verticalRecoilDeg: 14.8, syncOffsetMs: 25 },
  { title: 'TanVuu — final zone clutch', player: 'TanVuu', stage: 'Day 3', zone: 'AS', matchDay: '2026-08-21', fps: 60.0, verticalRecoilDeg: 14.1, syncOffsetMs: 2 },
].map((reel, index) => ({
  ...reel,
  videoUrl: video(index + 1),
  tournament: 'PUBG Asia Stars 2026',
  matchDay: new Date(`${reel.matchDay}T10:00:00+07:00`),
  isSimulated: true,
  endorsements: 0,
}));