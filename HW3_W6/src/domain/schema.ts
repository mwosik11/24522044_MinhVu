import { z } from 'zod';

/**
 * Runtime contract for the season feed. The JSON comes over the network (or from a
 * hand-edited file), so it is validated before any streak or table is computed from it.
 */
export const TeamSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'team id must be a lowercase slug'),
  name: z.string().min(1),
  shortName: z.string().min(2).max(4),
});

export const MatchStatusSchema = z.enum(['scheduled', 'live', 'finished', 'awarded', 'postponed', 'abandoned']);

const goals = z.number().int().min(0).max(99);

export const MatchSchema = z
  .object({
    id: z.string().min(1),
    round: z.number().int().min(1),
    kickoff: z.iso.datetime({ offset: true }),
    homeId: z.string(),
    awayId: z.string(),
    status: MatchStatusSchema,
    homeGoals: goals.optional(),
    awayGoals: goals.optional(),
    minute: z.number().int().min(0).max(130).optional(),
  })
  .superRefine((match, ctx) => {
    if (match.homeId === match.awayId) {
      ctx.addIssue({ code: 'custom', message: `match ${match.id}: a team cannot play itself`, path: ['awayId'] });
    }
    const needsScore = match.status === 'finished' || match.status === 'awarded' || match.status === 'live';
    const hasScore = match.homeGoals !== undefined && match.awayGoals !== undefined;
    if (needsScore && !hasScore) {
      ctx.addIssue({ code: 'custom', message: `match ${match.id}: status "${match.status}" requires a score`, path: ['homeGoals'] });
    }
    if (!needsScore && (match.homeGoals !== undefined || match.awayGoals !== undefined)) {
      ctx.addIssue({ code: 'custom', message: `match ${match.id}: status "${match.status}" cannot carry a score`, path: ['homeGoals'] });
    }
  });

export const MoodSchema = z.enum(['furious', 'heartbroken', 'numb', 'sarcastic', 'hopeful']);

export const ReactionSchema = z.object({
  id: z.string().min(1),
  matchId: z.string().min(1),
  author: z.string().min(1).max(40),
  mood: MoodSchema,
  text: z.string().min(1).max(280),
  postedAt: z.iso.datetime({ offset: true }),
});

export const PointDeductionSchema = z.object({
  teamId: z.string(),
  points: z.number().int().positive(),
  reason: z.string().min(1),
});

export const SeasonSchema = z
  .object({
    revision: z.string().min(1),
    league: z.string().min(1),
    season: z.string().regex(/^\d{4}-\d{2}$/),
    focusTeamId: z.string(),
    relegationSpots: z.number().int().min(1),
    teams: z.array(TeamSchema).min(4),
    matches: z.array(MatchSchema),
    reactions: z.array(ReactionSchema),
    pointDeductions: z.array(PointDeductionSchema).default([]),
  })
  .superRefine((season, ctx) => {
    const teamIds = new Set<string>();
    for (const team of season.teams) {
      if (teamIds.has(team.id)) ctx.addIssue({ code: 'custom', message: `duplicate team id "${team.id}"`, path: ['teams'] });
      teamIds.add(team.id);
    }
    if (!teamIds.has(season.focusTeamId)) {
      ctx.addIssue({ code: 'custom', message: `focusTeamId "${season.focusTeamId}" is not a team`, path: ['focusTeamId'] });
    }
    if (season.relegationSpots >= season.teams.length) {
      ctx.addIssue({ code: 'custom', message: 'relegationSpots must be smaller than the number of teams', path: ['relegationSpots'] });
    }
    const matchIds = new Set<string>();
    for (const match of season.matches) {
      if (matchIds.has(match.id)) ctx.addIssue({ code: 'custom', message: `duplicate match id "${match.id}"`, path: ['matches'] });
      matchIds.add(match.id);
      for (const id of [match.homeId, match.awayId]) {
        if (!teamIds.has(id)) ctx.addIssue({ code: 'custom', message: `match ${match.id}: unknown team "${id}"`, path: ['matches'] });
      }
    }
    for (const reaction of season.reactions) {
      if (!matchIds.has(reaction.matchId)) {
        ctx.addIssue({ code: 'custom', message: `reaction ${reaction.id}: unknown match "${reaction.matchId}"`, path: ['reactions'] });
      }
    }
    for (const deduction of season.pointDeductions) {
      if (!teamIds.has(deduction.teamId)) {
        ctx.addIssue({ code: 'custom', message: `deduction: unknown team "${deduction.teamId}"`, path: ['pointDeductions'] });
      }
    }
  });

export type Team = z.infer<typeof TeamSchema>;
export type MatchStatus = z.infer<typeof MatchStatusSchema>;
export type Match = z.infer<typeof MatchSchema>;
export type Mood = z.infer<typeof MoodSchema>;
export type Reaction = z.infer<typeof ReactionSchema>;
export type PointDeduction = z.infer<typeof PointDeductionSchema>;
export type Season = z.infer<typeof SeasonSchema>;

export class SeasonDataError extends Error {
  constructor(readonly issues: string[]) {
    super(`Season data is invalid: ${issues.slice(0, 3).join('; ')}${issues.length > 3 ? ` (+${issues.length - 3} more)` : ''}`);
    this.name = 'SeasonDataError';
  }
}

export function parseSeason(raw: unknown): Season {
  const result = SeasonSchema.safeParse(raw);
  if (!result.success) {
    throw new SeasonDataError(result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`));
  }
  return result.data;
}