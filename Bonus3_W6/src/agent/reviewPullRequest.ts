import 'dotenv/config';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { loadAgentConfig } from '../config/env.js';
import { renderReviewMarkdown, type PreviewSummary, type ReviewReportInput } from '../review/renderMarkdown.js';
import type { StaticFinding } from '../review/staticAudit.js';
import { createPullRequestReview, type InteractionsLike, type RetryPolicy } from './geminiReview.js';
import { connectReviewMcp, type ReviewMcpClient } from './mcpClient.js';

export interface RunReviewOptions {
  owner: string;
  repo: string;
  pullNumber: number;
  mcp: ReviewMcpClient;
  /** Omit to produce the deterministic report only (no API key, e.g. fork PRs without secrets). */
  gemini?: { interactions: InteractionsLike; model: string; retry?: RetryPolicy };
}

/** Collect deterministic evidence through the MCP tools, then (optionally) ask Gemini for a narrative. */
export async function runReview(options: RunReviewOptions): Promise<string> {
  const identity = { owner: options.owner, repo: options.repo, pull_number: options.pullNumber };
  const [audit, checks] = await Promise.all([
    options.mcp.callTool<{ findings: StaticFinding[]; filesWithIncompleteEvidence: string[] }>('audit_pull_request_diff', identity),
    options.mcp.callTool<{ headSha: string; checkRuns: Array<{ name: string; status: string; conclusion: string | null }> }>('get_pull_request_checks', identity),
  ]);
  // A missing preview artifact is a normal outcome (no preview job, or it failed): report it, don't fail.
  const preview = await options.mcp.callTool<PreviewSummary>('get_preview_audit', {}).catch(() => null);

  const report: ReviewReportInput = {
    owner: options.owner,
    repo: options.repo,
    pullNumber: options.pullNumber,
    headSha: checks.headSha,
    findings: audit.findings,
    filesWithIncompleteEvidence: audit.filesWithIncompleteEvidence,
    checks: checks.checkRuns,
    preview,
    modelReview: null,
    modelNote: 'GEMINI_API_KEY is not configured, so no model narrative was generated.',
  };

  if (options.gemini) {
    try {
      report.modelReview = await createPullRequestReview(
        { owner: options.owner, repo: options.repo, pullNumber: options.pullNumber },
        { interactions: options.gemini.interactions, model: options.gemini.model, callTool: (name, args) => options.mcp.callTool(name, args), ...(options.gemini.retry ? { retry: options.gemini.retry } : {}) },
      );
    } catch (error) {
      report.modelNote = `Gemini review failed: ${error instanceof Error ? error.message.slice(0, 300) : 'unknown error'}.`;
    }
  }
  return renderReviewMarkdown(report);
}

async function main() {
  const [owner, repo, rawNumber] = process.argv.slice(2);
  const pullNumber = Number(rawNumber);
  if (!owner || !repo || !Number.isInteger(pullNumber) || pullNumber < 1) {
    throw new Error('Usage: npm run review:pr -- <owner> <repo> <pull_number>');
  }
  const config = loadAgentConfig();
  const mcp = await connectReviewMcp({ baseUrl: config.MCP_BASE_URL, accessToken: config.MCP_ACCESS_TOKEN, origin: config.clientOrigin });
  try {
    const gemini = config.GEMINI_API_KEY
      ? { interactions: new GoogleGenAI({ apiKey: config.GEMINI_API_KEY }).interactions as unknown as InteractionsLike, model: config.GEMINI_MODEL }
      : undefined;
    const markdown = await runReview({ owner, repo, pullNumber, mcp, ...(gemini ? { gemini } : {}) });
    const outputDirectory = resolve(process.cwd(), 'artifacts');
    await mkdir(outputDirectory, { recursive: true });
    const outputPath = resolve(outputDirectory, `pr-${pullNumber}-review.md`);
    await writeFile(outputPath, markdown, { encoding: 'utf8', mode: 0o600 });
    console.error(`[review] report written to ${outputPath}`);
    if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown, 'utf8');
  } finally {
    await mcp.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error('[review] failed', error);
    process.exitCode = 1;
  });
}
