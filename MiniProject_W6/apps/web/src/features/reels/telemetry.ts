import type { RecoilSample } from '@s3t/contracts';

/** Frames per second over a sliding window of presentation timestamps (ms). */
export function fpsFromTimestamps(timestamps: number[], windowMs = 1_000): number {
  if (timestamps.length < 2) return 0;
  const last = timestamps[timestamps.length - 1] as number;
  const inWindow = timestamps.filter((t) => last - t <= windowMs);
  if (inWindow.length < 2) return 0;
  const span = last - (inWindow[0] as number);
  return span > 0 ? Math.round(((inWindow.length - 1) * 1_000) / span) : 0;
}

/** Linear interpolation of recoil telemetry at playback time `t` (seconds), clamped at both ends. */
export function recoilAt(samples: RecoilSample[], t: number): { pitchDeg: number; yawDeg: number } {
  if (samples.length === 0) return { pitchDeg: 0, yawDeg: 0 };
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  const first = sorted[0] as RecoilSample;
  const last = sorted[sorted.length - 1] as RecoilSample;
  if (t <= first.t) return { pitchDeg: first.pitchDeg, yawDeg: first.yawDeg };
  if (t >= last.t) return { pitchDeg: last.pitchDeg, yawDeg: last.yawDeg };
  const index = sorted.findIndex((sample) => sample.t >= t);
  const next = sorted[index] as RecoilSample;
  const prev = sorted[index - 1] as RecoilSample;
  const k = (t - prev.t) / (next.t - prev.t);
  const lerp = (a: number, b: number) => Math.round((a + (b - a) * k) * 10) / 10;
  return { pitchDeg: lerp(prev.pitchDeg, next.pitchDeg), yawDeg: lerp(prev.yawDeg, next.yawDeg) };
}

/** HUD health: green at >= 95% of the target frame rate. */
export const fpsHealthy = (fps: number, target: number) => fps >= target * 0.95;
