// Lighthouse accessibility gate (rubric: score >= 95) for every route of the e2e build.
// Starts the mock API and `vite preview` itself, so it runs the same way locally and in CI:
//   npm run lighthouse   (builds apps/web/dist-e2e first when it is missing)
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const ROUTES = ['/', '/tracker', '/reels', '/dossiers', '/dossier/riverside-playground-safety'];
const MIN_ACCESSIBILITY = 0.95;
const BASE = 'http://127.0.0.1:4173';

/** Each server runs in its own process group: `npm run preview` spawns vite as a grandchild, so we stop the whole group. */
function start(command, args, env = {}) {
  const child = spawn(command, args, { stdio: process.env.LH_DEBUG ? 'inherit' : 'ignore', detached: true, env: { ...process.env, ...env } });
  return () => {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {
      /* already stopped */
    }
  };
}
async function waitFor(url, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`${url} did not start`);
}

// The audited build is the e2e build (fixed test identity, mock API, no Pusher/Sentry), like Playwright's.
const E2E_ENV = { VITE_API_BASE_URL: 'http://127.0.0.1:4010', VITE_PUSHER_KEY: '', VITE_SENTRY_DSN: '' };
if (!existsSync('apps/web/dist-e2e/index.html')) {
  const build = spawnSync('npm', ['run', 'build:e2e', '-w', 'apps/web'], { stdio: 'inherit', env: { ...process.env, ...E2E_ENV } });
  if (build.status !== 0) throw new Error('e2e build failed');
}

/** Right after `npm run e2e`, Playwright's servers may still be shutting down: wait until the ports are free. */
async function waitUntilFree(url, timeoutMs = 20_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      await fetch(url, { signal: AbortSignal.timeout(1_000) });
    } catch {
      return; // connection refused: nothing listens any more
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`${url} is still in use`);
}
await Promise.all([waitUntilFree('http://127.0.0.1:4010/api/health'), waitUntilFree(BASE)]);

const stops = [
  start('node', ['tests/mock-api/server.mjs']),
  start('npm', ['run', 'preview', '-w', 'apps/web', '--', '--outDir', 'dist-e2e', '--port', '4173', '--strictPort', '--host', '127.0.0.1', '--bypass-lock'])
];
let chrome;
let failed = false;
try {
  await Promise.all([waitFor('http://127.0.0.1:4010/api/health'), waitFor(BASE)]);
  chrome = await chromeLauncher.launch({
    chromePath: process.env.CHROMIUM_EXECUTABLE_PATH || undefined,
    chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu']
  });
  const rows = [];
  for (const route of ROUTES) {
    const { lhr } = await lighthouse(`${BASE}${route}`, { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['accessibility', 'best-practices', 'performance'] });
    const score = (id) => Math.round((lhr.categories[id]?.score ?? 0) * 100);
    const accessibility = lhr.categories.accessibility.score ?? 0;
    const failedAudits = Object.values(lhr.audits).filter((a) => a.score === 0 && lhr.categories.accessibility.auditRefs.some((r) => r.id === a.id)).map((a) => a.id);
    rows.push({ route, accessibility: score('accessibility'), bestPractices: score('best-practices'), performance: score('performance'), lcpMs: Math.round(lhr.audits['largest-contentful-paint']?.numericValue ?? 0), failedAudits });
    if (accessibility < MIN_ACCESSIBILITY) failed = true;
  }
  console.table(rows.map(({ failedAudits, ...row }) => ({ ...row, failedAudits: failedAudits.join(' ') })));
  await mkdir('.lighthouse', { recursive: true });
  await writeFile('.lighthouse/summary.json', JSON.stringify(rows, null, 2));
  if (failed) console.error(`✖ Accessibility below ${MIN_ACCESSIBILITY * 100} on at least one route`);
} finally {
  await chrome?.kill();
  stops.forEach((stop) => stop());
}
process.exitCode = failed ? 1 : 0;
