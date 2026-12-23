import { Schema, model } from 'mongoose';

/**
 * MongoDB 8 collections. Every content collection is indexed on createdAt (feeds) and deduplicates
 * client retries through a unique clientRequestId key (slide 42, data layer contract).
 */

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true },
    authorName: { type: String, required: true, maxlength: 80 },
    body: { type: String, required: true, maxlength: 500 },
    mediaUrl: { type: String, default: null, maxlength: 2_048 },
    clientRequestId: { type: String, required: true, maxlength: 64 }
  },
  { collection: 'posts', timestamps: true, versionKey: false, strict: 'throw' }
);
postSchema.index({ createdAt: -1 });
postSchema.index({ authorUid: 1, clientRequestId: 1 }, { unique: true, name: 'uniq_post_request' });
export const PostModel = model('Post', postSchema);

const recoilSchema = new Schema({ t: Number, pitchDeg: Number, yawDeg: Number }, { _id: false });
const reelSchema = new Schema(
  {
    authorUid: { type: String, required: true },
    title: { type: String, required: true, maxlength: 120 },
    videoUrl: { type: String, required: true, maxlength: 2_048 },
    targetFps: { type: Number, required: true, min: 24, max: 120 },
    recoil: { type: [recoilSchema], default: [] },
    endorsements: { type: Number, default: 0, min: 0 },
    clientRequestId: { type: String, required: true, maxlength: 64 }
  },
  { collection: 'reels', timestamps: true, versionKey: false, strict: 'throw' }
);
reelSchema.index({ createdAt: -1 });
reelSchema.index({ authorUid: 1, clientRequestId: 1 }, { unique: true, name: 'uniq_reel_request' });
export const ReelModel = model('Reel', reelSchema);

const teamSchema = new Schema(
  {
    teamId: { type: String, required: true },
    name: { type: String, required: true },
    played: { type: Number, default: 0, min: 0 },
    won: { type: Number, default: 0, min: 0 },
    drawn: { type: Number, default: 0, min: 0 },
    lost: { type: Number, default: 0, min: 0 },
    goalsFor: { type: Number, default: 0, min: 0 },
    goalsAgainst: { type: Number, default: 0, min: 0 },
    points: { type: Number, default: 0, min: 0 }
  },
  { collection: 'teams', timestamps: true, versionKey: false, strict: 'throw' }
);
teamSchema.index({ teamId: 1 }, { unique: true });
export const TeamModel = model('Team', teamSchema);

const matchSchema = new Schema(
  {
    matchId: { type: String, required: true },
    teamId: { type: String, required: true },
    opponentId: { type: String, required: true },
    goalsFor: { type: Number, required: true, min: 0 },
    goalsAgainst: { type: Number, required: true, min: 0 },
    playedAt: { type: Date, required: true },
    recordedByUid: { type: String, required: true }
  },
  { collection: 'matches', timestamps: true, versionKey: false, strict: 'throw' }
);
matchSchema.index({ matchId: 1 }, { unique: true });
export const MatchModel = model('Match', matchSchema);

/** One snapshot per recorded match: the Streak collection that drives the live tracker channel. */
const streakSchema = new Schema(
  {
    teamId: { type: String, required: true },
    losingStreak: { type: Number, required: true, min: 0 },
    position: { type: Number, required: true, min: 1 },
    points: { type: Number, required: true, min: 0 },
    matchId: { type: String, default: null },
    // The recorded match id is the idempotency key of the request that produced this snapshot.
    clientRequestId: { type: String, required: true, maxlength: 64 }
  },
  { collection: 'streaks', timestamps: true, versionKey: false, strict: 'throw' }
);
streakSchema.index({ createdAt: -1 });
streakSchema.index({ teamId: 1, createdAt: -1 });
streakSchema.index({ clientRequestId: 1 }, { unique: true, name: 'uniq_streak_request' });
export const StreakModel = model('Streak', streakSchema);

const evidenceSchema = new Schema(
  {
    kind: { type: String, enum: ['document', 'image', 'video', 'testimony'], required: true },
    title: { type: String, required: true, maxlength: 160 },
    sourceUrl: { type: String, required: true, maxlength: 2_048 },
    verified: { type: Boolean, default: false },
    addedByUid: { type: String, required: true },
    clientRequestId: { type: String, required: true },
    createdAt: { type: Date, default: () => new Date() }
  },
  { versionKey: false }
);
const dossierSchema = new Schema(
  {
    _id: { type: String, required: true },
    title: { type: String, required: true, maxlength: 160 },
    summary: { type: String, required: true, maxlength: 1_000 },
    status: { type: String, enum: ['open', 'verified', 'closed'], default: 'open' },
    evidence: { type: [evidenceSchema], default: [] }
  },
  { collection: 'dossiers', timestamps: true, versionKey: false, strict: 'throw' }
);
dossierSchema.index({ createdAt: -1 });
export const DossierModel = model('Dossier', dossierSchema);

const petitionSchema = new Schema(
  {
    _id: { type: String, required: true },
    dossierId: { type: String, required: true },
    title: { type: String, required: true, maxlength: 160 },
    goal: { type: Number, required: true, min: 1 },
    signatures: { type: Number, default: 0, min: 0 }
  },
  { collection: 'petitions', timestamps: true, versionKey: false, strict: 'throw' }
);
petitionSchema.index({ dossierId: 1 }, { unique: true });
export const PetitionModel = model('Petition', petitionSchema);

/** One row per (petition, signer): the unique index makes "sign twice" impossible even under races. */
const signatureSchema = new Schema(
  { petitionId: { type: String, required: true }, uid: { type: String, required: true } },
  { collection: 'petition_signatures', timestamps: true, versionKey: false, strict: 'throw' }
);
signatureSchema.index({ petitionId: 1, uid: 1 }, { unique: true });
export const SignatureModel = model('PetitionSignature', signatureSchema);

export const ALL_MODELS = [PostModel, ReelModel, TeamModel, MatchModel, StreakModel, DossierModel, PetitionModel, SignatureModel];
