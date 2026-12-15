import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { createDemoWorkspace } from '../scripts/demoWorkspace.js';
import { Workspace } from '../src/lib/workspace.js';
import { createLogger } from '../src/lib/logger.js';
import type { ToolDeps } from '../src/tools/deps.js';

export async function demoWorkspace(): Promise<{ root: string; workspace: Workspace }> {
  const dir = await mkdtemp(path.join(tmpdir(), 'hw2-demo-'));
  const root = await createDemoWorkspace(dir);
  return { root, workspace: await Workspace.open(root) };
}

export const silentLogger = createLogger('test', { sink: () => {} });

/**
 * Chromium for browser tests: an explicit path, Playwright's own download (`npm run browsers`),
 * or a system Chrome. Browser tests are skipped (not failed) when none exists.
 */
export function chromiumPath(): string | undefined {
  const candidates = [
    process.env.CHROMIUM_EXECUTABLE_PATH,
    chromium.executablePath(),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  return candidates.find((p) => p && existsSync(p));
}

export function deps(workspace: Workspace, overrides: Partial<ToolDeps> = {}): ToolDeps {
  return {
    workspace,
    logger: silentLogger,
    allowedHosts: ['127.0.0.1', 'localhost'],
    chromiumExecutablePath: chromiumPath(),
    ...overrides,
  };
}