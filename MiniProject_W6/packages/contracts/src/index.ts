/**
 * S3T Pulse runtime contracts. apps/api parses every request body and builds every response with
 * these schemas; apps/web parses every response with the same schemas before it reaches React state.
 */
import { z } from 'zod';

export { z };

// ---------- primitives ----------
export const IdSchema = z.string().min(1).max(64);
export const ClientRequestIdSchema = z.uuid();
export const IsoDateSchema = z.iso.datetime({ offset: true });
export const HttpsUrlSchema = z.url({ protocol: /^https$/ }).max(2_048);
export const SlugSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/, 'lowercase slug');

export const ApiErrorSchema = z.object({
  error: z.string(),
  requestId: z.string().optional(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })).optional()
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const HealthSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.literal('s3t-pulse-api'),
  mongodb: z.enum(['up', 'down']),
  realtime: z.enum(['pusher', 'log-only'])
});
export type Health = z.infer<typeof HealthSchema>;

// ---------- fan reaction feed (Track B) ----------
export const PostSchema = z.object({
  id: IdSchema,
  authorUid: z.string(),
  authorName: z.string(),
  body: z.string(),
  mediaUrl: HttpsUrlSchema.nullable(),
  clientRequestId: ClientRequestIdSchema,
  createdAt: IsoDateSchema
});
export type Post = z.infer<typeof PostSchema>;

export const CreatePostInputSchema = z.strictObject({
  body: z.string().trim().min(1, 'Write something first').max(500, 'At most 500 characters'),
  mediaUrl: HttpsUrlSchema.nullable().default(null),
  clientRequestId: ClientRequestIdSchema
});
export type CreatePostInput = z.input<typeof CreatePostInputSchema>;

export const PostListSchema = z.array(PostSchema);

// ---------- Handcam POV reels (Track A) ----------
export const RecoilSampleSchema = z.object({ t: z.number().min(0), pitchDeg: z.number().min(-45).max(45), yawDeg: z.number().min(-45).max(45) });
export type RecoilSample = z.infer<typeof RecoilSampleSchema>;

export const ReelSchema = z.object({
  id: IdSchema,
  authorUid: z.string(),
  title: z.string(),
  videoUrl: HttpsUrlSchema,
  targetFps: z.number().int().min(24).max(120),
  recoil: z.array(RecoilSampleSchema).max(240),
  endorsements: z.number().int().min(0),
  clientRequestId: ClientRequestIdSchema,
  createdAt: IsoDateSchema
});
export type Reel = z.infer<typeof ReelSchema>;
export const ReelListSchema = z.array(ReelSchema);

export const CreateReelInputSchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  videoUrl: HttpsUrlSchema,
  targetFps: z.number().int().min(24).max(120).default(60),
  recoil: z.array(RecoilSampleSchema).max(240).default([]),
  clientRequestId: ClientRequestIdSchema
});
export type CreateReelInput = z.input<typeof CreateReelInputSchema>;

// ---------- Man Dan FC crisis & streak tracker (Track B) ----------
export const TRACKED_TEAM_ID = 'man-dan-fc';
export const RELEGATION_ZONE_SIZE = 3;

export const TableRowSchema = z.object({
  teamId: SlugSchema,
  name: z.string(),
  position: z.number().int().min(1),
  played: z.number().int().min(0),
  won: z.number().int().min(0),
  drawn: z.number().int().min(0),
  lost: z.number().int().min(0),
  goalsFor: z.number().int().min(0),
  goalsAgainst: z.number().int().min(0),
  goalDifference: z.number().int(),
  points: z.number().int().min(0)
});
export type TableRow = z.infer<typeof TableRowSchema>;

export const TrackerSchema = z.object({
  teamId: z.literal(TRACKED_TEAM_ID),
  teamName: z.string(),
  losingStreak: z.number().int().min(0),
  position: z.number().int().min(1),
  /** Positive = climbed since the previous snapshot, negative = dropped. */
  positionDelta: z.number().int(),
  table: z.array(TableRowSchema),
  relegationZoneSize: z.number().int().min(1),
  secondFromBottom: TableRowSchema,
  /** Man Dan FC points minus the second-from-bottom team's points. */
  pointsAboveSecondFromBottom: z.number().int(),
  lastMatch: z
    .object({ matchId: z.string(), opponentName: z.string(), goalsFor: z.number().int(), goalsAgainst: z.number().int(), playedAt: IsoDateSchema })
    .nullable(),
  updatedAt: IsoDateSchema
});
export type Tracker = z.infer<typeof TrackerSchema>;

export const RecordMatchInputSchema = z
  .strictObject({
    matchId: z.string().trim().min(1).max(64),
    opponentId: SlugSchema,
    goalsFor: z.number().int().min(0).max(30),
    goalsAgainst: z.number().int().min(0).max(30),
    playedAt: IsoDateSchema
  })
  .refine((value) => value.opponentId !== TRACKED_TEAM_ID, { path: ['opponentId'], message: 'A team cannot play itself' });
export type RecordMatchInput = z.infer<typeof RecordMatchInputSchema>;

// ---------- verified dossiers + atomic petitions (Track A) ----------
export const EvidenceKindSchema = z.enum(['document', 'image', 'video', 'testimony']);
export const EvidenceSchema = z.object({
  id: IdSchema,
  kind: EvidenceKindSchema,
  title: z.string(),
  sourceUrl: HttpsUrlSchema,
  verified: z.boolean(),
  addedByUid: z.string(),
  clientRequestId: ClientRequestIdSchema,
  createdAt: IsoDateSchema
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const PetitionSchema = z.object({
  id: IdSchema,
  dossierId: SlugSchema,
  title: z.string(),
  goal: z.number().int().min(1),
  signatures: z.number().int().min(0),
  createdAt: IsoDateSchema
});
export type Petition = z.infer<typeof PetitionSchema>;

export const DossierSummarySchema = z.object({
  id: SlugSchema,
  title: z.string(),
  summary: z.string(),
  status: z.enum(['open', 'verified', 'closed']),
  evidenceCount: z.number().int().min(0),
  petition: PetitionSchema.nullable(),
  createdAt: IsoDateSchema
});
export type DossierSummary = z.infer<typeof DossierSummarySchema>;
export const DossierListSchema = z.array(DossierSummarySchema);

export const DossierSchema = DossierSummarySchema.extend({ evidence: z.array(EvidenceSchema) });
export type Dossier = z.infer<typeof DossierSchema>;

export const AddEvidenceInputSchema = z.strictObject({
  kind: EvidenceKindSchema,
  title: z.string().trim().min(3, 'At least 3 characters').max(160),
  sourceUrl: HttpsUrlSchema,
  clientRequestId: ClientRequestIdSchema
});
export type AddEvidenceInput = z.infer<typeof AddEvidenceInputSchema>;

export const SignPetitionResultSchema = z.object({
  petitionId: IdSchema,
  signatures: z.number().int().min(0),
  alreadySigned: z.boolean()
});
export type SignPetitionResult = z.infer<typeof SignPetitionResultSchema>;

// ---------- direct signed media (zero RAM) ----------
const MB = 1024 * 1024;
export const MEDIA_TYPES = {
  'image/jpeg': { extension: 'jpg', maxBytes: 5 * MB },
  'image/png': { extension: 'png', maxBytes: 5 * MB },
  'image/webp': { extension: 'webp', maxBytes: 5 * MB },
  'video/mp4': { extension: 'mp4', maxBytes: 80 * MB },
  'video/webm': { extension: 'webm', maxBytes: 80 * MB }
} as const;
export type MediaType = keyof typeof MEDIA_TYPES;
export const MediaTypeSchema = z.enum(Object.keys(MEDIA_TYPES) as [MediaType, ...MediaType[]]);

export const MediaSignInputSchema = z
  .strictObject({ mimeType: MediaTypeSchema, size: z.number().int().positive() })
  .refine((value) => value.size <= MEDIA_TYPES[value.mimeType].maxBytes, { path: ['size'], message: 'File too large for this type' });
export type MediaSignInput = z.infer<typeof MediaSignInputSchema>;

export const MediaSignResultSchema = z.object({
  method: z.literal('PUT'),
  uploadUrl: HttpsUrlSchema,
  headers: z.object({ 'Content-Type': MediaTypeSchema, 'Content-Length': z.string() }),
  publicUrl: HttpsUrlSchema,
  key: z.string(),
  expiresIn: z.number().int().positive()
});
export type MediaSignResult = z.infer<typeof MediaSignResultSchema>;

// ---------- realtime (Change Streams → Pusher) ----------
export const REALTIME_CHANNELS = {
  posts: 'pulse-feed',
  reels: 'pulse-reels',
  streaks: 'pulse-tracker',
  petitions: 'pulse-petitions'
} as const;
export type RealtimeCollection = keyof typeof REALTIME_CHANNELS;
export const REALTIME_EVENT = 'changed';

export const RealtimeEventSchema = z.object({
  collection: z.enum(['posts', 'reels', 'streaks', 'petitions']),
  operation: z.enum(['insert', 'update', 'replace']),
  id: z.string(),
  document: z.record(z.string(), z.unknown()).nullable(),
  emittedAt: IsoDateSchema
});
export type RealtimeEvent = z.infer<typeof RealtimeEventSchema>;

/** Flattens Zod issues into the ApiError `issues` shape (used by the API and by web forms). */
export function toIssues(error: z.ZodError): Array<{ path: string; message: string }> {
  return error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}
