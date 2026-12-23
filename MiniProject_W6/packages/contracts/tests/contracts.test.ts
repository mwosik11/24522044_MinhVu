import { describe, expect, it } from 'vitest';
import {
  AddEvidenceInputSchema,
  CreatePostInputSchema,
  MediaSignInputSchema,
  RecordMatchInputSchema,
  ReelSchema,
  toIssues
} from '../src/index.js';

const uuid = '3f1c2a4e-8b7d-4c6e-9a1b-2c3d4e5f6a7b';

describe('runtime contracts', () => {
  it('trims and bounds fan reactions, defaulting mediaUrl to null', () => {
    expect(CreatePostInputSchema.parse({ body: '  Still believe  ', clientRequestId: uuid })).toEqual({ body: 'Still believe', mediaUrl: null, clientRequestId: uuid });
    expect(CreatePostInputSchema.safeParse({ body: 'x'.repeat(501), clientRequestId: uuid }).success).toBe(false);
    expect(CreatePostInputSchema.safeParse({ body: 'hi', clientRequestId: 'not-a-uuid' }).success).toBe(false);
  });

  it('refuses unknown keys so identity can never be smuggled in a body', () => {
    expect(CreatePostInputSchema.safeParse({ body: 'hi', clientRequestId: uuid, authorUid: 'victim' }).success).toBe(false);
  });

  it('accepts only https media URLs (no javascript:, no http)', () => {
    for (const url of ['javascript:alert(1)', 'http://cdn.test/a.png', 'data:image/png;base64,AA']) {
      expect(AddEvidenceInputSchema.safeParse({ kind: 'image', title: 'Photo', sourceUrl: url, clientRequestId: uuid }).success).toBe(false);
    }
    expect(AddEvidenceInputSchema.safeParse({ kind: 'image', title: 'Photo', sourceUrl: 'https://cdn.test/a.png', clientRequestId: uuid }).success).toBe(true);
  });

  it('caps media size per type', () => {
    expect(MediaSignInputSchema.safeParse({ mimeType: 'image/png', size: 6 * 1024 * 1024 }).success).toBe(false);
    expect(MediaSignInputSchema.safeParse({ mimeType: 'video/mp4', size: 60 * 1024 * 1024 }).success).toBe(true);
    expect(MediaSignInputSchema.safeParse({ mimeType: 'text/html', size: 10 }).success).toBe(false);
  });

  it('rejects a match where Man Dan FC plays itself', () => {
    const result = RecordMatchInputSchema.safeParse({ matchId: 'm1', opponentId: 'man-dan-fc', goalsFor: 0, goalsAgainst: 1, playedAt: '2026-12-20T15:00:00Z' });
    expect(result.success).toBe(false);
    if (!result.success) expect(toIssues(result.error)).toEqual([{ path: 'opponentId', message: 'A team cannot play itself' }]);
  });

  it('bounds reel fps and recoil telemetry', () => {
    const reel = { id: 'r', authorUid: 'u', title: 't', videoUrl: 'https://cdn.test/v.mp4', targetFps: 60, recoil: [{ t: 0, pitchDeg: 2, yawDeg: -1 }], endorsements: 0, clientRequestId: uuid, createdAt: '2026-12-20T15:00:00.000Z' };
    expect(ReelSchema.safeParse(reel).success).toBe(true);
    expect(ReelSchema.safeParse({ ...reel, targetFps: 240 }).success).toBe(false);
    expect(ReelSchema.safeParse({ ...reel, recoil: [{ t: 0, pitchDeg: 90, yawDeg: 0 }] }).success).toBe(false);
  });
});
