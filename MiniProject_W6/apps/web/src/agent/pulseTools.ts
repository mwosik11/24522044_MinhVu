import { z } from 'zod';
import { CreatePostInputSchema, DossierListSchema, PostSchema, SignPetitionResultSchema, TrackerSchema, type Post, type SignPetitionResult } from '@s3t/contracts';
import { api } from '../lib/api';
import { requestUserInteraction } from './consent';
import type { WebMcpClient, WebMcpTool } from './modelContext';

export interface PulseToolDeps {
  getToken(): Promise<string | null>;
  onPosted(post: Post): void;
  onSigned(result: SignPetitionResult): void;
}

const NoInput = z.strictObject({});
const SignInput = z.strictObject({ petitionId: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/).describe('Petition id from list_dossiers') });
const PostInput = z.strictObject({ body: z.string().trim().min(1).max(500).describe('The exact reaction text to publish') });

const schemaOf = (schema: z.ZodType) => z.toJSONSchema(schema) as Record<string, unknown>;

/** The browser does not validate arguments against inputSchema, so every tool parses its own input. */
function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input ?? {});
  if (!result.success) throw new Error(`Invalid input: ${result.error.issues.map((issue) => `${issue.path.join('.') || 'input'} ${issue.message}`).join('; ')}`);
  return result.data;
}

async function requireToken(deps: PulseToolDeps): Promise<string> {
  const token = await deps.getToken();
  if (!token) throw new Error('The user is not signed in. Ask them to sign in first; nothing was changed.');
  return token;
}

/**
 * S3T Pulse WebMCP tools. Read-only tools answer immediately; the two mutating tools run only after the
 * signed-in human approves the exact action in a native <dialog>. The API still verifies the Firebase token.
 */
export function createPulseTools(deps: PulseToolDeps): WebMcpTool[] {
  return [
    {
      name: 'get_tracker_status',
      description: 'Read-only. Current Man Dan FC losing streak, league position, position change and the gap to the second-from-bottom team.',
      inputSchema: schemaOf(NoInput),
      annotations: { readOnlyHint: true },
      async execute(input, client?: WebMcpClient) {
        parse(NoInput, input);
        const tracker = await api.get('/tracker', TrackerSchema, client?.signal ? { signal: client.signal } : {});
        return {
          team: tracker.teamName,
          losingStreak: tracker.losingStreak,
          position: tracker.position,
          positionDelta: tracker.positionDelta,
          secondFromBottom: tracker.secondFromBottom.name,
          pointsAboveSecondFromBottom: tracker.pointsAboveSecondFromBottom
        };
      }
    },
    {
      name: 'list_dossiers',
      description: 'Read-only. Lists verified civic dossiers with their petition id, signatures and goal.',
      inputSchema: schemaOf(NoInput),
      annotations: { readOnlyHint: true },
      async execute(input, client?: WebMcpClient) {
        parse(NoInput, input);
        const dossiers = await api.get('/dossiers', DossierListSchema, client?.signal ? { signal: client.signal } : {});
        return dossiers.map((d) => ({ id: d.id, title: d.title, status: d.status, petitionId: d.petition?.id ?? null, signatures: d.petition?.signatures ?? 0, goal: d.petition?.goal ?? null }));
      }
    },
    {
      name: 'sign_petition',
      description: 'MUTATING. Signs a petition as the signed-in user (one signature per person). Always waits for the human to approve in an on-page dialog.',
      inputSchema: schemaOf(SignInput),
      annotations: { readOnlyHint: false, destructiveHint: false },
      async execute(input, client?: WebMcpClient) {
        const { petitionId } = parse(SignInput, input);
        const token = await requireToken(deps);
        const approved = await requestUserInteraction(client, { tool: 'sign_petition', title: 'Sign this petition with your account?', details: [`Petition: ${petitionId}`, 'Your name is not shown publicly; one signature per account.'] });
        if (!approved) throw new Error('The user declined. Nothing was signed.');
        const result = await api.post(`/petitions/${encodeURIComponent(petitionId)}/sign`, {}, SignPetitionResultSchema, { token, ...(client?.signal ? { signal: client.signal } : {}) });
        deps.onSigned(result);
        return result;
      }
    },
    {
      name: 'post_fan_reaction',
      description: 'MUTATING. Publishes a matchday fan reaction under the signed-in user. The exact text is shown to the human, who must approve it.',
      inputSchema: schemaOf(PostInput),
      annotations: { readOnlyHint: false, destructiveHint: false },
      async execute(input, client?: WebMcpClient) {
        const { body } = parse(PostInput, input);
        const token = await requireToken(deps);
        const approved = await requestUserInteraction(client, { tool: 'post_fan_reaction', title: 'Publish this reaction under your name?', details: [`“${body}”`] });
        if (!approved) throw new Error('The user declined. Nothing was posted.');
        const payload = CreatePostInputSchema.parse({ body, clientRequestId: crypto.randomUUID() });
        const post = await api.post('/posts', payload, PostSchema, { token, ...(client?.signal ? { signal: client.signal } : {}) });
        deps.onPosted(post);
        return { posted: true, id: post.id };
      }
    }
  ];
}
