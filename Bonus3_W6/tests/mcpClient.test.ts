import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectReviewMcp } from '../src/agent/mcpClient.js';
import { TOKEN, startApp } from './helpers.js';

let ctx: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { ctx = await startApp(); });
afterAll(() => new Promise<void>((resolve) => ctx.server.close(() => resolve())));

describe('official MCP v2 client pinned to 2026-07-28 over Streamable HTTP', () => {
  it('lists the read-only tools and calls one end to end (agent → MCP → GitHub reader)', async () => {
    const mcp = await connectReviewMcp({ baseUrl: ctx.url, accessToken: TOKEN, origin: 'http://127.0.0.1:4300' });
    try {
      expect((await mcp.listToolNames()).sort()).toEqual(['audit_pull_request_diff', 'get_preview_audit', 'get_pull_request_checks', 'get_pull_request_context']);
      const checks = await mcp.callTool<{ headSha: string; checkRuns: unknown[] }>('get_pull_request_checks', { owner: 'o', repo: 'r', pull_number: 7 });
      expect(checks.headSha).toBe('abc123def456');
      expect(ctx.github.calls).toContain('checks');
    } finally {
      await mcp.close();
    }
  });

  it('surfaces tool errors (e.g. missing preview artifact) as exceptions', async () => {
    const mcp = await connectReviewMcp({ baseUrl: ctx.url, accessToken: TOKEN, origin: 'http://127.0.0.1:4300' });
    await expect(mcp.callTool('get_preview_audit', {})).rejects.toThrow(/Preview audit unavailable/);
    await mcp.close();
  });

  it('cannot connect with an Origin that is not allow-listed, or with a wrong token', async () => {
    await expect(connectReviewMcp({ baseUrl: ctx.url, accessToken: TOKEN, origin: 'http://evil.example' })).rejects.toThrow();
    await expect(connectReviewMcp({ baseUrl: ctx.url, accessToken: 'z'.repeat(64), origin: 'http://127.0.0.1:4300' })).rejects.toThrow();
  });
});
