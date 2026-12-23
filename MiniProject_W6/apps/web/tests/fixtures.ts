import type { Post, Tracker } from '@s3t/contracts';

export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const post = (n: number, extra: Partial<Post> = {}): Post => ({
  id: `p${n}`,
  authorUid: 'u',
  authorName: 'Fan',
  body: `reaction ${n}`,
  mediaUrl: null,
  clientRequestId: uuid(n),
  createdAt: new Date(Date.UTC(2026, 11, 20, 12, n)).toISOString(),
  ...extra
});

const row = (position: number, teamId: string, name: string, points: number) => ({ teamId, name, position, played: 10, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points });
export const tracker: Tracker = {
  teamId: 'man-dan-fc',
  teamName: 'Man Dan FC',
  losingStreak: 5,
  position: 4,
  positionDelta: -1,
  table: [row(1, 'alpha', 'Alpha', 20), row(2, 'beta', 'Beta', 15), row(3, 'gamma', 'Gamma', 12), row(4, 'man-dan-fc', 'Man Dan FC', 9), row(5, 'delta', 'Delta', 7)],
  relegationZoneSize: 3,
  secondFromBottom: row(4, 'man-dan-fc', 'Man Dan FC', 9),
  pointsAboveSecondFromBottom: 0,
  lastMatch: { matchId: 'm1', opponentName: 'Alpha', goalsFor: 0, goalsAgainst: 2, playedAt: '2026-12-20T15:00:00.000Z' },
  updatedAt: '2026-12-20T17:00:00.000Z'
};
