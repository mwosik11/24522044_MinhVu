import { describe, expect, it } from 'vitest';
import { fpsFromTimestamps, fpsHealthy, recoilAt } from '../src/features/reels/telemetry';

describe('Handcam HUD telemetry', () => {
  it('measures 60 fps from 16.67 ms frame spacing and ignores frames outside the window', () => {
    const frames = Array.from({ length: 121 }, (_, i) => i * (1000 / 60));
    expect(fpsFromTimestamps(frames)).toBe(60);
    expect(fpsFromTimestamps([0, 1000 / 30, 2000 / 30, 3000 / 30])).toBe(30);
    expect(fpsFromTimestamps([5])).toBe(0);
  });
  it('flags a stream below 95% of its target', () => {
    expect(fpsHealthy(58, 60)).toBe(true);
    expect(fpsHealthy(50, 60)).toBe(false);
  });
  it('interpolates recoil linearly and clamps at both ends', () => {
    const samples = [{ t: 0, pitchDeg: 0, yawDeg: 0 }, { t: 1, pitchDeg: 4, yawDeg: -2 }];
    expect(recoilAt(samples, 0.5)).toEqual({ pitchDeg: 2, yawDeg: -1 });
    expect(recoilAt(samples, -1)).toEqual({ pitchDeg: 0, yawDeg: 0 });
    expect(recoilAt(samples, 9)).toEqual({ pitchDeg: 4, yawDeg: -2 });
    expect(recoilAt([], 1)).toEqual({ pitchDeg: 0, yawDeg: 0 });
  });
});
