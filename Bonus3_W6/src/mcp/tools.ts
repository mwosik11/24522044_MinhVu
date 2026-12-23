import * as z from 'zod/v4';
import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import type { McpServer } from '@modelcontextprotocol/server';
import type { GitHubReader } from '../github/githubClient.js';
import { auditDiffs } from '../review/staticAudit.js';

const PullRequestInput = z.object({
  // Must start with a letter/digit: "." and ".." would turn `repos/../…` into a different API path.
  owner: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/),
  repo: z.string().regex(/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$/).refine((v) => v !== '.' && v !== '..', 'invalid repository name'),
  pull_number: z.number().int().positive()
});
const FileOutput = z.object({
  filename: z.string(), status: z.string(), additions: z.number(), deletions: z.number(), changes: z.number(),
  patch: z.string().optional(), patchTruncated: z.boolean().optional(), patchUnavailable: z.boolean().optional()
});
const PullRequestOutput = z.object({
  pullRequest: z.object({
    number: z.number(), title: z.string().max(500), body: z.string().max(12_000).nullable(), bodyTruncated: z.boolean(), state: z.string(), draft: z.boolean(),
    baseRef: z.string().max(300), headRef: z.string().max(300), headSha: z.string().max(100), author: z.string().max(100), htmlUrl: z.string().max(2_048)
  }),
  files: z.array(FileOutput), totalChangedFiles: z.number()
});
const ChecksOutput = z.object({
  headSha: z.string(),
  checkRuns: z.array(z.object({ name: z.string().max(300), status: z.string().max(100), conclusion: z.string().max(100).nullable(), detailsUrl: z.string().max(2_048).nullable() })).max(500)
});
const AuditOutput = z.object({
  findings: z.array(z.object({ severity: z.enum(['critical', 'high', 'medium', 'low']), file: z.string(), line: z.number().nullable(), rule: z.string(), detail: z.string() })),
  filesWithIncompleteEvidence: z.array(z.string()),
  findingCount: z.number()
});
const PreviewOutput = z.object({
  url: z.string().max(2_048), checkedAt: z.string().max(80), title: z.string().max(300), status: z.number().nullable(),
  accessibilitySnapshot: z.string().max(30_000), issues: z.array(z.string().max(500)).max(100), consoleErrors: z.array(z.string().max(500)).max(50),
  webVitals: z.object({ lcpMs: z.number().nullable(), cls: z.number().finite().min(0).max(100), inpMs: z.number().nullable() }),
  trace: z.object({ file: z.string().max(300), events: z.number().int().min(0) }).nullable()
});

export interface McpToolDependencies {
  github: GitHubReader;
  previewAuditPath: string;
  /** Directory the preview audit must stay inside (defaults to the process working directory). */
  workspaceRoot?: string;
}

/** Every tool is read-only; this list is asserted by tests so a write tool cannot slip in. */
export const REVIEW_TOOL_NAMES = ['get_pull_request_context', 'get_pull_request_checks', 'audit_pull_request_diff', 'get_preview_audit'] as const;

export function registerReviewTools(server: McpServer, dependencies: McpToolDependencies): void {
  server.registerTool('get_pull_request_context', {
    description: 'Read-only: retrieve pull request title, description, author, base/head refs and changed file patches.',
    inputSchema: PullRequestInput,
    outputSchema: PullRequestOutput,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, async ({ owner, repo, pull_number }) => {
    const context = await dependencies.github.getPullRequestContext(owner, repo, pull_number);
    return { content: [{ type: 'text', text: JSON.stringify(context) }], structuredContent: context };
  });

  server.registerTool('get_pull_request_checks', {
    description: 'Read-only: retrieve GitHub Actions/check-run status for the pull request head commit.',
    inputSchema: PullRequestInput,
    outputSchema: ChecksOutput,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, async ({ owner, repo, pull_number }) => {
    const pullRequest = await dependencies.github.getPullRequest(owner, repo, pull_number);
    const result = { headSha: pullRequest.headSha, checkRuns: await dependencies.github.getCheckRuns(owner, repo, pullRequest.headSha) };
    return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
  });

  server.registerTool('audit_pull_request_diff', {
    description: 'Read-only: run deterministic static safety checks against added lines in changed PR file patches.',
    inputSchema: PullRequestInput,
    outputSchema: AuditOutput,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, async ({ owner, repo, pull_number }) => {
    const files = await dependencies.github.getPullRequestFiles(owner, repo, pull_number);
    const findings = auditDiffs(files);
    const filesWithIncompleteEvidence = files.filter((f) => f.patchTruncated || f.patchUnavailable).map((f) => f.filename);
    const result = { findings, findingCount: findings.length, filesWithIncompleteEvidence };
    return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
  });

  server.registerTool('get_preview_audit', {
    description: 'Read-only: return the JSON snapshot produced by the Playwright preview audit job (accessibility tree, browser errors, LCP/CLS/INP and the Chrome DevTools trace summary).',
    inputSchema: z.object({}),
    outputSchema: PreviewOutput,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }, async () => {
    const root = resolve(dependencies.workspaceRoot ?? process.cwd());
    const target = resolve(root, dependencies.previewAuditPath);
    const rel = relative(root, target);
    if (isAbsolute(rel) || rel.startsWith('..')) {
      return { isError: true, content: [{ type: 'text', text: 'Preview audit path must remain inside the workspace.' }] };
    }
    try {
      // Compare real paths on both sides: the workspace itself may be reached through a symlink
      // (macOS tmp and home folders live under /private), which must not look like an escape.
      const [resolvedRoot, resolvedTarget] = await Promise.all([realpath(root), realpath(target)]);
      const resolvedRelative = relative(resolvedRoot, resolvedTarget);
      if (isAbsolute(resolvedRelative) || resolvedRelative.startsWith('..')) {
        return { isError: true, content: [{ type: 'text', text: 'Preview audit symlink resolves outside the workspace.' }] };
      }
      const metadata = await stat(resolvedTarget);
      if (metadata.size > 256 * 1024) {
        return { isError: true, content: [{ type: 'text', text: 'Preview audit exceeds the 256 KiB safety limit.' }] };
      }
      const parsed = PreviewOutput.parse(JSON.parse(await readFile(resolvedTarget, 'utf8')));
      return { content: [{ type: 'text', text: JSON.stringify(parsed) }], structuredContent: parsed };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Preview audit file unavailable';
      return { isError: true, content: [{ type: 'text', text: `Preview audit unavailable or invalid: ${message}` }] };
    }
  });
}
