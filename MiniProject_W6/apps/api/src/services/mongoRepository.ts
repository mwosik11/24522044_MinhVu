import mongoose from 'mongoose';
import { TRACKED_TEAM_ID, type DossierSummary, type Evidence, type Petition, type Post, type Reel } from '@s3t/contracts';
import { DossierModel, MatchModel, PetitionModel, PostModel, ReelModel, SignatureModel, StreakModel, TeamModel, ALL_MODELS } from '../models/index.js';
import { ConflictError, NotFoundError, type PulseRepository } from './repository.js';
import { buildTracker, outcome, rankTable, type TeamRecord } from './tracker.js';

export const isDuplicateKey = (error: unknown) => typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 11000;
const iso = (value: unknown) => (value instanceof Date ? value : new Date(String(value))).toISOString();
const clamp = (limit: number) => Math.min(Math.max(Math.trunc(limit) || 20, 1), 50);

type Doc = Record<string, unknown> & { _id: unknown };

const toPost = (d: Doc): Post => ({
  id: String(d._id),
  authorUid: String(d['authorUid']),
  authorName: String(d['authorName']),
  body: String(d['body']),
  mediaUrl: (d['mediaUrl'] as string | null) ?? null,
  clientRequestId: String(d['clientRequestId']),
  createdAt: iso(d['createdAt'])
});

const toReel = (d: Doc): Reel => ({
  id: String(d._id),
  authorUid: String(d['authorUid']),
  title: String(d['title']),
  videoUrl: String(d['videoUrl']),
  targetFps: Number(d['targetFps']),
  recoil: ((d['recoil'] as Array<{ t: number; pitchDeg: number; yawDeg: number }>) ?? []).map(({ t, pitchDeg, yawDeg }) => ({ t, pitchDeg, yawDeg })),
  endorsements: Number(d['endorsements'] ?? 0),
  clientRequestId: String(d['clientRequestId']),
  createdAt: iso(d['createdAt'])
});

const toEvidence = (d: Doc): Evidence => ({
  id: String(d._id),
  kind: d['kind'] as Evidence['kind'],
  title: String(d['title']),
  sourceUrl: String(d['sourceUrl']),
  verified: Boolean(d['verified']),
  addedByUid: String(d['addedByUid']),
  clientRequestId: String(d['clientRequestId']),
  createdAt: iso(d['createdAt'])
});

const toPetition = (d: Doc): Petition => ({
  id: String(d._id),
  dossierId: String(d['dossierId']),
  title: String(d['title']),
  goal: Number(d['goal']),
  signatures: Number(d['signatures'] ?? 0),
  createdAt: iso(d['createdAt'])
});

function toSummary(d: Doc, petition: Doc | undefined): DossierSummary {
  return {
    id: String(d._id),
    title: String(d['title']),
    summary: String(d['summary']),
    status: d['status'] as DossierSummary['status'],
    evidenceCount: Array.isArray(d['evidence']) ? d['evidence'].length : Number(d['evidenceCount'] ?? 0),
    petition: petition ? toPetition(petition) : null,
    createdAt: iso(d['createdAt'])
  };
}

/** Insert, or return the stored document for a retried idempotency key (the unique index decides races). */
async function insertOnce<T>(insert: () => Promise<{ toObject(): unknown }>, find: () => Promise<unknown>, map: (d: Doc) => T) {
  try {
    const created = await insert();
    return { value: map(created.toObject() as Doc), created: true };
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const existing = (await find()) as Doc | null;
    if (!existing) throw error;
    return { value: map(existing), created: false };
  }
}

async function loadTracker(session?: mongoose.ClientSession) {
  const opts = session ? { session } : {};
  const [teams, snapshots, lastMatch] = await Promise.all([
    TeamModel.find({}, null, opts).lean(),
    StreakModel.find({ teamId: TRACKED_TEAM_ID }, null, opts).sort({ createdAt: -1, _id: -1 }).limit(2).lean(),
    MatchModel.findOne({ teamId: TRACKED_TEAM_ID }, null, opts).sort({ playedAt: -1, _id: -1 }).lean()
  ]);
  const opponent = lastMatch ? teams.find((team) => team.teamId === lastMatch.opponentId) : undefined;
  return buildTracker(
    teams as unknown as TeamRecord[],
    { latest: (snapshots[0] as never) ?? null, previous: (snapshots[1] as never) ?? null },
    lastMatch
      ? { matchId: lastMatch.matchId, opponentName: opponent?.name ?? lastMatch.opponentId, goalsFor: lastMatch.goalsFor, goalsAgainst: lastMatch.goalsAgainst, playedAt: lastMatch.playedAt }
      : null
  );
}

export const mongoRepository: PulseRepository = {
  async ping() {
    try {
      await mongoose.connection.db?.admin().command({ ping: 1 });
      return mongoose.connection.readyState === 1;
    } catch {
      return false;
    }
  },

  listPosts: async (limit) => (await PostModel.find().sort({ createdAt: -1 }).limit(clamp(limit)).lean()).map((d) => toPost(d as Doc)),
  createPost: (input) =>
    insertOnce(() => PostModel.create(input), () => PostModel.findOne({ authorUid: input.authorUid, clientRequestId: input.clientRequestId }).lean(), toPost),

  listReels: async (limit) => (await ReelModel.find().sort({ createdAt: -1 }).limit(clamp(limit)).lean()).map((d) => toReel(d as Doc)),
  createReel: (input) =>
    insertOnce(() => ReelModel.create(input), () => ReelModel.findOne({ authorUid: input.authorUid, clientRequestId: input.clientRequestId }).lean(), toReel),

  getTracker: () => loadTracker(),

  /**
   * One multi-document transaction: the match row (unique matchId = idempotency), both teams' $inc
   * table updates and the new streak snapshot commit together or not at all.
   */
  async recordMatch(input, recordedByUid) {
    if (await MatchModel.exists({ matchId: input.matchId })) return { value: await loadTracker(), created: false };
    const session = await mongoose.startSession();
    try {
      let tracker: Awaited<ReturnType<typeof loadTracker>> | undefined;
      await session.withTransaction(async () => {
        await MatchModel.create([{ ...input, playedAt: new Date(input.playedAt), teamId: TRACKED_TEAM_ID, recordedByUid }], { session });
        const home = outcome(input.goalsFor, input.goalsAgainst);
        const away = outcome(input.goalsAgainst, input.goalsFor);
        const inc = (o: typeof home, gf: number, ga: number) => ({ $inc: { played: 1, won: o.won, drawn: o.drawn, lost: o.lost, goalsFor: gf, goalsAgainst: ga, points: o.points } });
        const tracked = await TeamModel.updateOne({ teamId: TRACKED_TEAM_ID }, inc(home, input.goalsFor, input.goalsAgainst), { session });
        const opponent = await TeamModel.updateOne({ teamId: input.opponentId }, inc(away, input.goalsAgainst, input.goalsFor), { session });
        if (tracked.matchedCount !== 1 || opponent.matchedCount !== 1) throw new NotFoundError(`Unknown team: ${input.opponentId}`);

        const teams = (await TeamModel.find({}, null, { session }).lean()) as unknown as TeamRecord[];
        const row = rankTable(teams).find((team) => team.teamId === TRACKED_TEAM_ID);
        const latest = await StreakModel.findOne({ teamId: TRACKED_TEAM_ID }, null, { session }).sort({ createdAt: -1, _id: -1 }).lean();
        await StreakModel.create(
          [{ teamId: TRACKED_TEAM_ID, losingStreak: home.lost ? (latest?.losingStreak ?? 0) + 1 : 0, position: row?.position ?? 1, points: row?.points ?? 0, matchId: input.matchId, clientRequestId: input.matchId }],
          { session }
        );
        tracker = await loadTracker(session);
      });
      if (!tracker) throw new Error('Match transaction committed without a tracker snapshot');
      return { value: tracker, created: true };
    } catch (error) {
      if (isDuplicateKey(error)) return { value: await loadTracker(), created: false };
      throw error;
    } finally {
      await session.endSession();
    }
  },

  async listDossiers() {
    const [dossiers, petitions] = await Promise.all([
      DossierModel.aggregate<Doc>([{ $sort: { createdAt: -1 } }, { $project: { title: 1, summary: 1, status: 1, createdAt: 1, evidenceCount: { $size: '$evidence' } } }]),
      PetitionModel.find().lean()
    ]);
    return dossiers.map((d) => toSummary(d, petitions.find((p) => p.dossierId === d._id) as Doc | undefined));
  },

  async getDossier(id) {
    const [dossier, petition] = await Promise.all([DossierModel.findById(id).lean(), PetitionModel.findOne({ dossierId: id }).lean()]);
    if (!dossier) return null;
    const evidence = [...(dossier.evidence as unknown as Doc[])].sort((a, b) => iso(b['createdAt']).localeCompare(iso(a['createdAt'])));
    return { ...toSummary(dossier as unknown as Doc, petition as Doc | undefined), evidence: evidence.map(toEvidence) };
  },

  /** Atomic, idempotent $push: the filter refuses a second item with the same clientRequestId and caps the array. */
  async addEvidence(dossierId, input, addedByUid) {
    const item = { ...input, verified: false, addedByUid, createdAt: new Date() };
    const updated = await DossierModel.findOneAndUpdate(
      { _id: dossierId, status: { $ne: 'closed' }, 'evidence.clientRequestId': { $ne: input.clientRequestId }, 'evidence.199': { $exists: false } },
      { $push: { evidence: item } },
      { returnDocument: 'after', projection: { evidence: { $slice: -1 } } }
    ).lean();
    if (updated) return { value: toEvidence(updated.evidence[0] as unknown as Doc), created: true };

    const existing = await DossierModel.findById(dossierId, { status: 1, evidence: { $elemMatch: { clientRequestId: input.clientRequestId } } }).lean();
    if (!existing) throw new NotFoundError('Dossier not found');
    const replay = existing.evidence?.[0];
    if (replay) return { value: toEvidence(replay as unknown as Doc), created: false };
    throw new ConflictError(existing.status === 'closed' ? 'This dossier is closed' : 'This dossier reached its evidence limit');
  },

  /**
   * Atomic signature: the unique (petitionId, uid) row and the $inc counter are written in one
   * transaction, so the counter always equals the number of distinct signers.
   */
  async signPetition(petitionId, uid) {
    if (!(await PetitionModel.exists({ _id: petitionId }))) throw new NotFoundError('Petition not found');
    const session = await mongoose.startSession();
    try {
      let signatures = 0;
      await session.withTransaction(async () => {
        await SignatureModel.create([{ petitionId, uid }], { session });
        const updated = await PetitionModel.findOneAndUpdate({ _id: petitionId }, { $inc: { signatures: 1 } }, { session, returnDocument: 'after' }).lean();
        signatures = updated?.signatures ?? 0;
      });
      return { petitionId, signatures, alreadySigned: false };
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
      const current = await PetitionModel.findById(petitionId).lean();
      return { petitionId, signatures: current?.signatures ?? 0, alreadySigned: true };
    } finally {
      await session.endSession();
    }
  }
};

/** Unique indexes back every idempotency rule, so they must exist before the API accepts writes. */
export async function ensureIndexes(): Promise<void> {
  await Promise.all(ALL_MODELS.map((model) => model.createIndexes()));
}
