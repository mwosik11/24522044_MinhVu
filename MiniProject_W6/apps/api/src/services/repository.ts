import type {
  AddEvidenceInput,
  Dossier,
  DossierSummary,
  Evidence,
  Post,
  RecordMatchInput,
  Reel,
  SignPetitionResult,
  Tracker
} from '@s3t/contracts';

export interface Created<T> { value: T; created: boolean }

export interface NewPost { authorUid: string; authorName: string; body: string; mediaUrl: string | null; clientRequestId: string }
export interface NewReel {
  authorUid: string;
  title: string;
  videoUrl: string;
  targetFps: number;
  recoil: Array<{ t: number; pitchDeg: number; yawDeg: number }>;
  clientRequestId: string;
}

export class NotFoundError extends Error {
  readonly status = 404;
}
export class ConflictError extends Error {
  readonly status = 409;
}

/** Everything the HTTP layer needs. MongoDB implements it; route tests use an in-memory fake. */
export interface PulseRepository {
  ping(): Promise<boolean>;
  listPosts(limit: number): Promise<Post[]>;
  createPost(input: NewPost): Promise<Created<Post>>;
  listReels(limit: number): Promise<Reel[]>;
  createReel(input: NewReel): Promise<Created<Reel>>;
  getTracker(): Promise<Tracker>;
  recordMatch(input: RecordMatchInput, recordedByUid: string): Promise<Created<Tracker>>;
  listDossiers(): Promise<DossierSummary[]>;
  getDossier(id: string): Promise<Dossier | null>;
  addEvidence(dossierId: string, input: AddEvidenceInput, addedByUid: string): Promise<Created<Evidence>>;
  signPetition(petitionId: string, uid: string): Promise<SignPetitionResult>;
}
