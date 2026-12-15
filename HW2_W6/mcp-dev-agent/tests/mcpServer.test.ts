import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Server } from 'node:http';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { startStaticServer } from '../scripts/staticServer.js';
import { chromiumPath, demoWorkspace } from './helpers.js';

const SERVER = ['--import', 'tsx', path.resolve('src/server.ts')];

let client: Client | undefined;
afterEach(async () => {
  await client?.close();
  client = undefined;
});

async function connect(root: string) {
  const env: Record<string, string> = { ...(process.env as Record<string, string>), MCP_WORKSPACE_ROOT: root };
  const chrome = chromiumPath();
  if (chrome) env.CHROMIUM_EXECUTABLE_PATH = chrome;
  const transport = new StdioClientTransport({ command: process.execPath, args: SERVER, env, stderr: 'pipe' });
  client = new Client({ name: 'vitest', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  await client.connect(transport);
  return client;
}

function text(result: { content: unknown }): string {
  const first = (result.content as Array<{ type: string; text?: string }>)[0];
  return first?.type === 'text' ? (first.text ?? '') : '';
}

describe('MCP server over stdio (official v2 client)', () => {
  it('lists exactly three tools with schemas and honest annotations', async () => {
    const { root } = await demoWorkspace();
    const { tools } = await (await connect(root)).listTools();
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

    expect(Object.keys(byName).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
    expect(byName.scan_env_secrets?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    expect(byName.audit_wcag_route?.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: true });
    expect(byName.propose_a11y_patch?.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
    for (const tool of tools) {
      expect(tool.inputSchema.type).toBe('object');
      expect(tool.outputSchema?.type).toBe('object');
      expect(tool.description?.length).toBeGreaterThan(40);
    }
  });

  it('scan_env_secrets returns structuredContent matching its outputSchema', async () => {
    const { root } = await demoWorkspace();
    const result = await (await connect(root)).callTool({ name: 'scan_env_secrets', arguments: {} });
    expect(result.isError).toBeFalsy();
    expect(text(result)).toMatch(/^8 finding\(s\) in 9 file\(s\)/);
    expect(result.structuredContent).toMatchObject({ scannedFiles: 9, summary: { high: 7, low: 1 } });
  });

  it('returns isError (not a protocol error) for paths outside the workspace', async () => {
    const { root } = await demoWorkspace();
    const c = await connect(root);
    const scan = await c.callTool({ name: 'scan_env_secrets', arguments: { dir: '../..' } });
    expect(scan.isError).toBe(true);
    const patch = await c.callTool({ name: 'propose_a11y_patch', arguments: { file: '../../etc/passwd.tsx' } });
    expect(patch.isError).toBe(true);
    expect(text(patch)).toMatch(/escapes the workspace root/);
  });

  it('propose_a11y_patch refuses non-JSX files', async () => {
    const { root } = await demoWorkspace();
    const result = await (await connect(root)).callTool({ name: 'propose_a11y_patch', arguments: { file: 'src/config.ts' } });
    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/Only \.tsx and \.jsx/);
  });

  it('propose_a11y_patch dryRun returns a unified diff and leaves the file alone', async () => {
    const { root } = await demoWorkspace();
    const file = path.join(root, 'src/EvidenceCard.tsx');
    const before = await readFile(file, 'utf8');
    const result = await (await connect(root)).callTool({
      name: 'propose_a11y_patch',
      arguments: { file: 'src/EvidenceCard.tsx', dryRun: true },
    });
    const data = result.structuredContent as { applied: boolean; changed: boolean; fixedCount: number; manualCount: number; patch: string };
    expect(data).toMatchObject({ applied: false, changed: true, fixedCount: 4, manualCount: 2 });
    expect(data.patch).toMatch(/^--- a\/src\/EvidenceCard.tsx/m);
    expect(data.patch).toMatch(/^\+\+\+ b\/src\/EvidenceCard.tsx/m);
    expect(await readFile(file, 'utf8')).toBe(before);
  });

  it('propose_a11y_patch writes when not a dry run, and a second call is a no-op', async () => {
    const { root } = await demoWorkspace();
    const c = await connect(root);
    const first = await c.callTool({ name: 'propose_a11y_patch', arguments: { file: 'src/EvidenceCard.tsx' } });
    expect(first.structuredContent).toMatchObject({ applied: true });
    const second = await c.callTool({ name: 'propose_a11y_patch', arguments: { file: 'src/EvidenceCard.tsx' } });
    expect(second.structuredContent).toMatchObject({ applied: false, changed: false, fixedCount: 0 });
  });

  it('audit_wcag_route blocks hosts outside the allowlist with isError', async () => {
    const { root } = await demoWorkspace();
    const result = await (await connect(root)).callTool({
      name: 'audit_wcag_route',
      arguments: { url: 'http://169.254.169.254/latest/meta-data/' },
    });
    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/not in AUDIT_ALLOWED_HOSTS/);
  });

  it('rejects invalid arguments through schema validation', async () => {
    const { root } = await demoWorkspace();
    const result = await (await connect(root))
      .callTool({ name: 'audit_wcag_route', arguments: { url: 'not a url' } })
      .catch((err: unknown) => ({ isError: true, content: [{ type: 'text', text: String(err) }] }));
    expect(result.isError).toBe(true);
  });
});

describe.skipIf(!chromiumPath())('audit_wcag_route end to end', () => {
  let server: Server;
  let base: string;
  let root: string;
  beforeAll(async () => {
    ({ root } = await demoWorkspace());
    ({ server, url: base } = await startStaticServer(path.join(root, 'public')));
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it('audits a local page through MCP', async () => {
    const result = await (await connect(root)).callTool({ name: 'audit_wcag_route', arguments: { url: `${base}/index.html` } });
    expect(result.isError).toBeFalsy();
    const data = result.structuredContent as { violationCount: number; byImpact: Record<string, number> };
    expect(data.violationCount).toBeGreaterThanOrEqual(9);
    expect(data.byImpact.critical).toBeGreaterThan(0);
  });
});

describe('stdio hygiene', () => {
  it('writes nothing but JSON-RPC frames to stdout; logs go to stderr', async () => {
    const { root } = await demoWorkspace();
    const child = spawn(process.execPath, SERVER, { env: { ...process.env, MCP_WORKSPACE_ROOT: root } });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d: Buffer) => (stdout += d.toString()));
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));

    const send = (msg: object) => child.stdin.write(`${JSON.stringify(msg)}\n`);
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'raw', version: '0' } },
    });
    await waitFor(() => stdout.includes('"id":1'));
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'scan_env_secrets', arguments: {} } });
    await waitFor(() => stdout.includes('"id":2'));
    child.kill();

    const lines = stdout.split('\n').filter(Boolean);
    expect(lines.length).toBeGreaterThanOrEqual(2);
    for (const line of lines) expect(JSON.parse(line)).toMatchObject({ jsonrpc: '2.0' });
    expect(stderr).toMatch(/ready on stdio/);
    expect(stderr).toMatch(/scan_env_secrets/);
  });
});

async function waitFor(check: () => boolean, timeoutMs = 15000) {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 50));
  }
}