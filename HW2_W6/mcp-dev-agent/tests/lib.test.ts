import { mkdtemp, mkdir, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/lib/logger.js';
import { errorMessage, fail, ok } from '../src/lib/toolResult.js';
import { Workspace, WorkspaceError } from '../src/lib/workspace.js';

describe('logger', () => {
  it('writes leveled lines to the sink and filters below the minimum level', () => {
    const lines: string[] = [];
    const log = createLogger('unit', { level: 'warn', sink: (l) => lines.push(l) });
    log.info('hidden');
    log.warn('shown', { n: 1 });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/WARN unit: shown \{"n":1\}$/);
  });
});

describe('Workspace guard', () => {
  async function ws() {
    const root = await mkdtemp(path.join(tmpdir(), 'hw2-ws-'));
    await mkdir(path.join(root, 'src'));
    await writeFile(path.join(root, 'src/a.tsx'), 'x');
    return { root, workspace: await Workspace.open(root) };
  }

  it('resolves paths inside the root', async () => {
    const { workspace } = await ws();
    const file = await workspace.resolve('src/a.tsx');
    expect(workspace.relative(file)).toBe('src/a.tsx');
  });

  it.each(['../outside', 'src/../../etc/passwd', '/etc/passwd', 'a\0b'])('rejects %j', async (bad) => {
    const { workspace } = await ws();
    await expect(workspace.resolve(bad)).rejects.toBeInstanceOf(WorkspaceError);
  });

  it('rejects a symlink that points outside the root', async () => {
    const { root, workspace } = await ws();
    const outside = await mkdtemp(path.join(tmpdir(), 'hw2-out-'));
    await symlink(outside, path.join(root, 'escape'));
    await expect(workspace.resolve('escape')).rejects.toThrow(/escapes the workspace root/);
  });

  it('refuses a missing root', async () => {
    await expect(Workspace.open('/definitely/not/here')).rejects.toBeInstanceOf(WorkspaceError);
  });
});

describe('tool results', () => {
  it('ok() returns text content plus structuredContent', () => {
    const r = ok('done', { count: 2 });
    expect(r.content[0]?.text).toContain('done');
    expect(r.structuredContent).toEqual({ count: 2 });
  });
  it('fail() marks expected failures with isError instead of throwing', () => {
    expect(fail('nope')).toMatchObject({ isError: true, content: [{ type: 'text', text: 'nope' }] });
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage('raw')).toBe('raw');
  });
});

describe('config', () => {
  it('uses safe defaults: workspace "." and loopback-only audit hosts', () => {
    const cfg = loadConfig({});
    expect(cfg.MCP_WORKSPACE_ROOT).toBe('.');
    expect(cfg.AUDIT_ALLOWED_HOSTS).toEqual(['localhost', '127.0.0.1', '[::1]']);
  });
  it('splits and trims a custom host list', () => {
    expect(loadConfig({ AUDIT_ALLOWED_HOSTS: ' a.test , b.test ' }).AUDIT_ALLOWED_HOSTS).toEqual(['a.test', 'b.test']);
  });
});