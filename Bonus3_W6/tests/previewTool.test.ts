import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { connectReviewMcp } from '../src/agent/mcpClient.js';
import { TOKEN, startApp } from './helpers.js';

const valid = { url: 'http://127.0.0.1:4173', checkedAt: '2026-12-21T00:00:00Z', title: 'Preview', status: 200, accessibilitySnapshot: '- heading "Preview"', issues: [], consoleErrors: [], webVitals: { lcpMs: 800, cls: 0, inpMs: 30 }, trace: { file: 'preview-trace.json', events: 10 } };

async function call(workspaceRoot: string, previewAuditPath: string) {
  const ctx = await startApp({ workspaceRoot, previewAuditPath });
  const mcp = await connectReviewMcp({ baseUrl: ctx.url, accessToken: TOKEN, origin: 'http://127.0.0.1:4300' });
  try {
    return await mcp.callTool('get_preview_audit', {}).then((v) => ({ ok: true as const, v }), (e: Error) => ({ ok: false as const, e: e.message }));
  } finally {
    await mcp.close();
    await new Promise<void>((r) => ctx.server.close(() => r()));
  }
}

describe('get_preview_audit — untrusted artifact handling', () => {
  it('returns a schema-valid artifact', async () => {
    const root = mkdtempSync(join(tmpdir(), 'b3-'));
    mkdirSync(join(root, 'artifacts'));
    writeFileSync(join(root, 'artifacts/preview-audit.json'), JSON.stringify(valid));
    const res = await call(root, 'artifacts/preview-audit.json');
    expect(res).toMatchObject({ ok: true, v: { webVitals: { inpMs: 30 } } });
  });

  it('accepts a workspace reached through a symlinked path (macOS: /var → /private/var)', async () => {
    const real = mkdtempSync(join(tmpdir(), 'b3-real-'));
    mkdirSync(join(real, 'artifacts'));
    writeFileSync(join(real, 'artifacts/preview-audit.json'), JSON.stringify(valid));
    const alias = join(mkdtempSync(join(tmpdir(), 'b3-alias-')), 'workspace');
    symlinkSync(real, alias);
    const res = await call(alias, 'artifacts/preview-audit.json');
    expect(res).toMatchObject({ ok: true, v: { webVitals: { inpMs: 30 } } });
  });

  it('rejects path traversal, symlinks leaving the workspace and schema-invalid JSON', async () => {
    const root = mkdtempSync(join(tmpdir(), 'b3-'));
    mkdirSync(join(root, 'artifacts'));
    // The symlink target is a real file outside the workspace on every OS (not /etc/hostname, absent on macOS).
    const outside = join(mkdtempSync(join(tmpdir(), 'b3-outside-')), 'secret.json');
    writeFileSync(outside, JSON.stringify(valid));
    symlinkSync(outside, join(root, 'artifacts/link.json'));
    writeFileSync(join(root, 'artifacts/bad.json'), JSON.stringify({ ...valid, webVitals: { cls: 'x' } }));
    expect(await call(root, '../outside.json')).toMatchObject({ ok: false, e: expect.stringContaining('inside the workspace') });
    expect(await call(root, 'artifacts/link.json')).toMatchObject({ ok: false, e: expect.stringContaining('outside the workspace') });
    expect(await call(root, 'artifacts/bad.json')).toMatchObject({ ok: false, e: expect.stringContaining('invalid') });
  });
});
