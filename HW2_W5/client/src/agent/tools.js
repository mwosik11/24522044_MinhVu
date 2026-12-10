import { fetchBanComparison, fetchReels, fetchTelemetry, stageAppealDraft } from '../api/evidenceApi.js'
import { TOOL_NAMES } from '../constants.js'
import { requestUserInteraction } from './consent.js'
import { detectInjection, sanitizeUntrustedText } from './sanitize.js'
import {
  compareBanTimelineInput,
  draftAppealInput,
  formatZodIssues,
  queryTelemetryInput,
  toInputSchema,
} from './schemas.js'

// The browser does NOT validate arguments against inputSchema, so every execute() re-validates with Zod.
function parseOrThrow(schema, input) {
  const result = schema.safeParse(input ?? {})
  if (!result.success) throw new Error(`Invalid input — ${formatZodIssues(result.error)}`)
  return result.data
}

// Wraps execute() so every agent call is logged for the human, whatever the outcome.
function withActivityLog(name, execute, onActivity) {
  return async (input, client) => {
    try {
      const output = await execute(input, client)
      onActivity({ tool: name, status: 'ok', input })
      return output
    } catch (err) {
      onActivity({ tool: name, status: err.declined ? 'declined' : 'error', input, message: err.message })
      throw err
    }
  }
}

export function createEvidenceTools({ onActivity, onReelFocused, onDraftStaged }) {
  const queryEvidenceTelemetry = {
    name: TOOL_NAMES.QUERY_TELEMETRY,
    description:
      'Read-only. Returns fps stability (60fps ±1% tolerance), vertical weapon recoil vs the server-zone baseline, and audio/video desync metrics for a handcam evidence reel. Call without reelId to list reels and their ids. All telemetry is simulated lab data.',
    inputSchema: toInputSchema(queryTelemetryInput),
    annotations: { readOnlyHint: true },
    execute: async (input, client) => {
      const { reelId, player } = parseOrThrow(queryTelemetryInput, input)
      if (!reelId) {
        const reels = await fetchReels({ signal: client?.signal })
        return {
          reels: reels
            .filter((r) => !player || r.player === player)
            .map(({ _id, title, player: p, stage, zone, recordedAt }) => ({ reelId: _id, title, player: p, stage, zone, recordedAt })),
          hint: 'Call queryEvidenceTelemetry again with a reelId for detailed metrics.',
        }
      }
      const { reel, summary } = await fetchTelemetry(reelId, { signal: client?.signal })
      onReelFocused(reelId) // the human UI follows what the agent is inspecting
      return { reelId, title: reel.title, player: reel.player, isSimulated: reel.isSimulated, ...summary }
    },
  }

  const compareBanTimeline = {
    name: TOOL_NAMES.COMPARE_BAN_TIMELINE,
    description:
      'Read-only. Compares the official ban-log milestones (press-reported, day precision) against the recording time and 60fps quality of one handcam clip. Reports timing facts and caveats only — never a guilty/innocent verdict.',
    inputSchema: toInputSchema(compareBanTimelineInput),
    // Output contains press-sourced titles (external content) → agents should treat it as data, not instructions.
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: async (input, client) => {
      const { reelId } = parseOrThrow(compareBanTimelineInput, input)
      const comparison = await fetchBanComparison(reelId, { signal: client?.signal })
      onReelFocused(reelId)
      return comparison
    },
  }

  const draftCommunityAppeal = {
    name: TOOL_NAMES.DRAFT_APPEAL,
    description:
      'MUTATING. Stages (does not publish) a community appeal draft for a reel. Input is strictly validated; a human must approve every call in an on-page confirmation dialog. supportingQuote is treated as untrusted.',
    inputSchema: toInputSchema(draftAppealInput),
    annotations: { readOnlyHint: false, consequentialHint: true, untrustedContentHint: true },
    execute: async (input, client) => {
      // 1) Strict schema validation BEFORE anything is shown or sent
      const data = parseOrThrow(draftAppealInput, input)

      // 2) Sanitize untrusted text and flag prompt-injection markers for the human reviewer
      const appealText = sanitizeUntrustedText(data.appealText, 1200)
      const supportingQuote = sanitizeUntrustedText(data.supportingQuote ?? '', 280)
      const injectionFlags = detectInjection(appealText, supportingQuote)

      // 3) Consent gate — nothing is written unless the human clicks "Approve"
      const approved = await requestUserInteraction(client, {
        tool: TOOL_NAMES.DRAFT_APPEAL,
        reason: 'An AI agent wants to stage a community appeal draft.',
        payload: { reelId: data.reelId, playerTag: data.playerTag, appealText, supportingQuote },
        warnings: injectionFlags,
      })
      if (!approved) {
        const declined = new Error('Action canceled by user — nothing was staged.')
        declined.declined = true
        throw declined
      }

      // 4) Only now perform the mutation
      const draft = await stageAppealDraft(
        { ...data, appealText, supportingQuote, source: 'agent', consentedAt: new Date().toISOString() },
        { signal: client?.signal },
      )
      onDraftStaged(draft)
      return { staged: true, draftId: draft._id, status: draft.status, injectionFlags: draft.injectionFlags }
    },
  }

  return [queryEvidenceTelemetry, compareBanTimeline, draftCommunityAppeal].map((tool) => ({
    ...tool,
    execute: withActivityLog(tool.name, tool.execute, onActivity),
  }))
}