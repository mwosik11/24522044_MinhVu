// Pure functions: no database access → easy to unit test.

export const TARGET_FPS = 60;
export const FPS_TOLERANCE = 0.01; // ±1%
export const ONE_FRAME_MS = 1000 / TARGET_FPS; // 16.7 ms
export const ZONE_BASELINE_DEG = Object.freeze({ AS: 14.0, KR: 13.6, SEA: 14.4 });

const round = (value, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

function mean(values) {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function stdDev(values) {
  const m = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - m) ** 2)));
}

export function fpsBadge(pctWithinTolerance, meanFps) {
  if (pctWithinTolerance >= 95) return 'NOMINAL';
  if (meanFps >= 55) return 'MARGINAL';
  return 'DESYNC';
}

export function summarizeTelemetry(frames, zone) {
  if (!Array.isArray(frames) || frames.length === 0) {
    return { sampleCount: 0, fps: null, recoil: null, desync: null };
  }

  const fpsValues = frames.map((f) => f.fps);
  const recoilValues = frames.map((f) => f.recoilDeg);
  const syncValues = frames.map((f) => f.syncOffsetMs);

  const low = TARGET_FPS * (1 - FPS_TOLERANCE);
  const high = TARGET_FPS * (1 + FPS_TOLERANCE);
  const within = fpsValues.filter((v) => v >= low && v <= high).length;
  const pctWithinTolerance = round((within / fpsValues.length) * 100, 1);
  const meanFps = round(mean(fpsValues));

  const baseline = ZONE_BASELINE_DEG[zone] ?? ZONE_BASELINE_DEG.AS;
  const meanRecoil = round(mean(recoilValues));

  return {
    sampleCount: frames.length,
    fps: {
      mean: meanFps,
      min: round(Math.min(...fpsValues)),
      stdDev: round(stdDev(fpsValues)),
      pctWithinTolerance,
      badge: fpsBadge(pctWithinTolerance, meanFps),
    },
    recoil: {
      meanDeg: meanRecoil,
      maxDeg: round(Math.max(...recoilValues)),
      stdDevDeg: round(stdDev(recoilValues)),
      zone,
      zoneBaselineDeg: baseline,
      deltaVsBaselineDeg: round(meanRecoil - baseline),
    },
    desync: {
      meanAbsMs: round(mean(syncValues.map(Math.abs))),
      maxAbsMs: round(Math.max(...syncValues.map(Math.abs))),
      samplesOverOneFrame: syncValues.filter((v) => Math.abs(v) > ONE_FRAME_MS).length,
    },
  };
}