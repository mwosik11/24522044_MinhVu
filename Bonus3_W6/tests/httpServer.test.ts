import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { META, TOKEN, startApp } from './helpers.js';

let ctx: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { ctx = await startApp(); });
afterAll(() => new Promise<void>((resolve) => ctx.server.close(() => resolve())));

const ORIGIN = 'http://127.0.0.1:4300';
const good = (method: string, name?: string) => ({
  'Content-Type': 'application/json',
  Accept: 'application/json, text/event-stream',
  Authorization: `Bearer ${TOKEN}`,
  Origin: ORIGIN,
  'MCP-Protocol-Version': '2026-07-28',
  'Mcp-Method': method,
  ...(name ? { 'Mcp-Name': name } : {}),
});
const callBody = (name: string, args: Record<string, unknown> = { owner: 'o', repo: 'r', pull_number: 7 }, version = '2026-07-28') =>
  ({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args, _meta: META(version) } });

async function post(headers: Record<string, string>, body: unknown) {
  const res = await fetch(ctx.url, { method: 'POST', headers, body: JSON.stringify(body) });
  return { status: res.status, json: (await res.json()) as { result?: any; error?: { code: number; message: string } } };
}

describe('Guardrail 02 — Origin defence (HTTP 403)', () => {
  it('rejects a request WITHOUT an Origin header', async () => {
    const { Origin: _omit, ...headers } = good('tools/list');
    const res = await post(headers, { jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: META() } });
    expect(res.status).toBe(403);
    expect(res.json.error?.message).toContain('Origin header is required');
  });

  it('rejects a foreign Origin (DNS rebinding page) before authentication', async () => {
    const res = await post({ ...good('tools/list'), Origin: 'http://evil.example', Authorization: 'Bearer wrong' }, {});
    expect(res.status).toBe(403);
  });

  it('rejects a rebound Host header even with the right Origin', async () => {
    const res = await fetch(ctx.url.replace('127.0.0.1', 'localhost'), { method: 'POST', headers: { ...good('tools/list') }, body: '{}' });
    expect(res.status).not.toBe(403); // localhost:<port> is allowed…
    const rebound = await new Promise<number>((resolve, reject) => {
      // …but an attacker-controlled name resolving to 127.0.0.1 is not (raw request to set Host).
      import('node:http').then(({ request }) => {
        const req = request({ host: '127.0.0.1', port: ctx.port, path: '/mcp', method: 'POST', headers: { ...good('tools/list'), Host: `rebind.attacker.example:${ctx.port}` } }, (r) => { r.resume(); resolve(r.statusCode ?? 0); });
        req.on('error', reject);
        req.end('{}');
      });
    });
    expect(rebound).toBe(403);
  });
});

describe('bearer authentication', () => {
  it('401 + WWW-Authenticate for a missing or wrong token', async () => {
    const { Authorization: _a, ...noAuth } = good('tools/list');
    const res = await fetch(ctx.url, { method: 'POST', headers: noAuth, body: '{}' });
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toContain('Bearer');
    expect((await post({ ...good('tools/list'), Authorization: `Bearer ${'b'.repeat(64)}` }, {})).status).toBe(401);
  });
});

describe('MCP 2026-07-28 stateless protocol (validated by the SDK, legacy: reject)', () => {
  it('serves tools/list without any initialize handshake and exposes only read-only tools', async () => {
    const res = await post(good('tools/list'), { jsonrpc: '2.0', id: 1, method: 'tools/list', params: { _meta: META() } });
    expect(res.status).toBe(200);
    const tools = res.json.result.tools as Array<{ name: string; annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean } }>;
    expect(tools.map((t) => t.name).sort()).toEqual(['audit_pull_request_diff', 'get_preview_audit', 'get_pull_request_checks', 'get_pull_request_context']);
    expect(tools.every((t) => t.annotations?.readOnlyHint === true && t.annotations?.destructiveHint === false)).toBe(true);
    expect(tools.every((t) => /^[a-z]+(_[a-z]+)+$/.test(t.name))).toBe(true); // snake_case
  });

  it('runs tools/call and returns structured findings with line numbers', async () => {
    const res = await post(good('tools/call', 'audit_pull_request_diff'), callBody('audit_pull_request_diff'));
    expect(res.status).toBe(200);
    const content = res.json.result.structuredContent;
    expect(content.findings).toEqual(expect.arrayContaining([
      expect.objectContaining({ rule: 'UNSAFE_HTML_SINK', file: 'src/App.tsx', line: 11 }),
      expect.objectContaining({ rule: 'CLIENT_BUNDLED_SECRET', line: 12 }),
    ]));
    expect(content.filesWithIncompleteEvidence).toEqual(['big.bin']);
  });

  it.each([
    ['MCP-Protocol-Version header missing', (h: Record<string, string>) => { const { 'MCP-Protocol-Version': _v, ...rest } = h; return rest; }],
    ['Mcp-Method does not match body.method', (h: Record<string, string>) => ({ ...h, 'Mcp-Method': 'tools/list' })],
    ['Mcp-Name does not match params.name', (h: Record<string, string>) => ({ ...h, 'Mcp-Name': 'get_pull_request_checks' })],
  ])('400 / -32020 when %s', async (_label, mutate) => {
    const res = await post(mutate(good('tools/call', 'audit_pull_request_diff')), callBody('audit_pull_request_diff'));
    expect(res.status).toBe(400);
    expect(res.json.error?.code).toBe(-32020);
  });

  it('refuses the 2025-era initialize handshake and unknown revisions with -32022', async () => {
    const legacy = await post({ ...good('initialize'), 'MCP-Protocol-Version': '2025-11-25' }, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'old', version: '1' } } });
    expect(legacy.json.error?.code).toBe(-32022);
    const future = await post({ ...good('tools/call', 'audit_pull_request_diff'), 'MCP-Protocol-Version': '2099-01-01' }, callBody('audit_pull_request_diff', undefined, '2099-01-01'));
    expect(future.json.error?.code).toBe(-32022);
  });

  it('rejects invalid tool input (snake_case pull_number must be a positive integer)', async () => {
    const res = await post(good('tools/call', 'get_pull_request_checks'), callBody('get_pull_request_checks', { owner: 'o', repo: 'r', pull_number: -1 }));
    expect(res.json.result?.isError ?? Boolean(res.json.error)).toBe(true);
  });

  it('rejects "." / ".." owner or repo names that would traverse the GitHub API path', async () => {
    for (const args of [{ owner: '..', repo: 'r', pull_number: 1 }, { owner: 'o', repo: '..', pull_number: 1 }]) {
      const res = await post(good('tools/call', 'get_pull_request_context'), callBody('get_pull_request_context', args));
      expect(res.json.result?.isError ?? Boolean(res.json.error)).toBe(true);
    }
    expect(ctx.github.calls).not.toContain('context');
  });

  it('get_preview_audit reports a missing artifact as a tool error, not a crash', async () => {
    const res = await post(good('tools/call', 'get_preview_audit'), callBody('get_preview_audit', {}));
    expect(res.status).toBe(200);
    expect(res.json.result.isError).toBe(true);
  });

  it('GET /mcp is 405 (no SSE session stream in the stateless profile)', async () => {
    const res = await fetch(ctx.url, { headers: { Origin: ORIGIN, Authorization: `Bearer ${TOKEN}` } });
    expect(res.status).toBe(405);
  });
});
