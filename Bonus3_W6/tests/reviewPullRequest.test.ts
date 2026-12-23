import { describe, expect, it, vi } from 'vitest';
import { runReview } from '../src/agent/reviewPullRequest.js';
import type { ReviewMcpClient } from '../src/agent/mcpClient.js';

function fakeMcp(previewAvailable = false): ReviewMcpClient & { callTool: ReturnType<typeof vi.fn> } {
  const callTool = vi.fn(async (name: string) => {
    if (name === 'audit_pull_request_diff') return { findings: [{ severity: 'high', file: 'a.ts', line: 3, rule: 'UNSAFE_HTML_SINK', detail: 'x' }], filesWithIncompleteEvidence: [] };
    if (name === 'get_pull_request_checks') return { headSha: 'deadbeefcafe', checkRuns: [{ name: 'CI', status: 'completed', conclusion: 'success' }] };
    if (name === 'get_preview_audit') {
      if (!previewAvailable) throw new Error('Preview audit unavailable');
      return { url: 'u', status: 200, issues: [], consoleErrors: [], webVitals: { lcpMs: 900, cls: 0, inpMs: 24 }, trace: null };
    }
    return {};
  });
  return { callTool, listToolNames: vi.fn(), close: vi.fn() } as never;
}

describe('runReview', () => {
  it('without a Gemini key: deterministic report from MCP evidence, explicit note, no model call', async () => {
    const mcp = fakeMcp();
    const md = await runReview({ owner: 'o', repo: 'r', pullNumber: 3, mcp });
    expect(md).toContain('`a.ts:3`');
    expect(md).toContain('No preview audit artifact');
    expect(md).toContain('GEMINI_API_KEY is not configured');
  });

  it('with Gemini: includes the narrative and the preview vitals', async () => {
    const mcp = fakeMcp(true);
    const interactions = { create: vi.fn(async () => ({ output_text: 'Recommendation: ready for maintainer review' })) };
    const md = await runReview({ owner: 'o', repo: 'r', pullNumber: 3, mcp, gemini: { interactions, model: 'm' } });
    expect(md).toContain('Recommendation: ready for maintainer review');
    expect(md).toContain('| INP | 24 ms ✅ |');
  });

  it('a Gemini outage degrades to the deterministic report instead of failing the job', async () => {
    const interactions = { create: vi.fn(async () => { throw new Error('503 overloaded'); }) };
    const md = await runReview({ owner: 'o', repo: 'r', pullNumber: 3, mcp: fakeMcp(), gemini: { interactions, model: 'm', retry: { attempts: 3, baseDelayMs: 0 } } });
    expect(interactions.create).toHaveBeenCalledTimes(3); // retried, then degraded
    expect(md).toContain('Gemini review failed: 503 overloaded');
    expect(md).toContain('UNSAFE_HTML_SINK');
  });
});
