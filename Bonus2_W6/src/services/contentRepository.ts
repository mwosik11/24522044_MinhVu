import { Post } from '../mongo/models/Post.js';
import { Reel } from '../mongo/models/Reel.js';
import { StreakSnapshot } from '../mongo/models/StreakSnapshot.js';

export interface NewPost { authorUid: string; username: string; caption: string; mediaUrl: string; clientRequestId: string }
export interface NewReel { authorUid: string; title: string; videoUrl: string; fps: number; verticalRecoilDeg: number; clientRequestId: string }
export interface NewStreak {
  recordedByUid: string; teamId: string; teamName: string; consecutiveLosses: number; leaguePosition: number; points: number; sourceMatchId: string;
}

/** JSON-safe document: `_id` becomes `id`, dates become ISO strings. */
export type ContentView = Record<string, unknown> & { id: string; createdAt: string; updatedAt: string };
export interface CreateResult { document: ContentView; created: boolean }

export interface ContentRepository {
  createPost(input: NewPost): Promise<CreateResult>;
  listPosts(limit: number): Promise<ContentView[]>;
  createReel(input: NewReel): Promise<CreateResult>;
  listReels(limit: number): Promise<ContentView[]>;
  recordStreak(input: NewStreak): Promise<CreateResult>;
  listLatestStreaks(): Promise<ContentView[]>;
}

export function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 11000;
}

export function toView(document: Record<string, unknown>): ContentView {
  const { _id, ...rest } = document;
  const view: Record<string, unknown> = { id: String(_id) };
  for (const [key, value] of Object.entries(rest)) view[key] = value instanceof Date ? value.toISOString() : value;
  return view as ContentView;
}

/**
 * Insert, or return the document already stored under the same idempotency key.
 * The unique index decides the race, so two concurrent retries still produce one document.
 */
async function insertOnce(
  insert: () => Promise<{ toObject(): Record<string, unknown> }>,
  findExisting: () => Promise<Record<string, unknown> | null>
): Promise<CreateResult> {
  try {
    const created = await insert();
    return { document: toView(created.toObject()), created: true };
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    const existing = await findExisting();
    if (!existing) throw error;
    return { document: toView(existing), created: false };
  }
}

const clampLimit = (limit: number) => Math.min(Math.max(Math.trunc(limit) || 20, 1), 100);

export const mongoContentRepository: ContentRepository = {
  createPost: (input) =>
    insertOnce(
      () => Post.create(input),
      () => Post.findOne({ authorUid: input.authorUid, clientRequestId: input.clientRequestId }).lean()
    ),
  listPosts: async (limit) => (await Post.find().sort({ createdAt: -1 }).limit(clampLimit(limit)).lean()).map(toView),
  createReel: (input) =>
    insertOnce(
      () => Reel.create(input),
      () => Reel.findOne({ authorUid: input.authorUid, clientRequestId: input.clientRequestId }).lean()
    ),
  listReels: async (limit) => (await Reel.find().sort({ createdAt: -1 }).limit(clampLimit(limit)).lean()).map(toView),
  recordStreak: (input) =>
    insertOnce(
      () => StreakSnapshot.create(input),
      () => StreakSnapshot.findOne({ sourceMatchId: input.sourceMatchId }).lean()
    ),
  listLatestStreaks: async () =>
    (
      await StreakSnapshot.aggregate<Record<string, unknown>>([
        { $sort: { teamId: 1, createdAt: -1 } },
        { $group: { _id: '$teamId', latest: { $first: '$$ROOT' } } },
        { $replaceRoot: { newRoot: '$latest' } },
        { $sort: { leaguePosition: 1 } }
      ])
    ).map(toView)
};

/** Unique indexes back the deduplication, so they must exist before the API accepts writes. */
export async function ensureContentIndexes(): Promise<void> {
  await Promise.all([Post.createIndexes(), Reel.createIndexes(), StreakSnapshot.createIndexes()]);
}
