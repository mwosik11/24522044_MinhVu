import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { auditPreview } from '../../src/preview/runPreviewAudit.js';

const executablePath = process.env.CHROMIUM_EXECUTABLE_PATH;
const options = (tracePath?: string) => ({ ...(tracePath ? { tracePath } : {}), ...(executablePath ? { executablePath } : {}) });

test('audits the preview app: ARIA snapshot, LCP/CLS, INP from a real interaction and a DevTools trace', async () => {
  const tracePath = join(mkdtempSync(join(tmpdir(), 'b3-trace-')), 'preview-trace.json');
  const report = await auditPreview('http://127.0.0.1:4173', options(tracePath));

  expect(report.status).toBe(200);
  expect(report.title).toContain('Bonus3 PR preview');
  expect(report.accessibilitySnapshot).toContain('heading "Media Social Platform');
  expect(report.issues).toEqual([]);
  expect(report.consoleErrors).toEqual([]);
  expect(report.webVitals.lcpMs).toBeGreaterThan(0);
  expect(report.webVitals.inpMs).not.toBeNull();
  expect(report.webVitals.cls).toBeLessThan(0.1);
  expect(report.trace?.file).toBe('preview-trace.json');
  expect(report.trace?.events).toBeGreaterThan(100);
});

test('flags accessibility regressions and console errors on a broken preview', async () => {
  const report = await auditPreview('http://127.0.0.1:4174', options());
  expect(report.issues).toEqual(expect.arrayContaining([
    expect.stringContaining('no accessible name'),
    expect.stringContaining('missing an alt'),
    expect.stringContaining('no label'),
    expect.stringContaining('no lang attribute'),
  ]));
  expect(report.consoleErrors).toEqual(expect.arrayContaining([expect.stringContaining('fixture: boom')]));
  expect(report.trace).toBeNull();
});

test('refuses non-HTTP preview URLs', async () => {
  await expect(auditPreview('file:///etc/passwd')).rejects.toThrow(/HTTP or HTTPS/);
});

test('the preview:audit CLI (run through tsx, like CI) writes the artifact and the DevTools trace', async () => {
  const { execFileSync } = await import('node:child_process');
  const { readFileSync } = await import('node:fs');
  const dir = mkdtempSync(join(tmpdir(), 'b3-cli-'));
  const auditPath = join(dir, 'preview-audit.json');
  execFileSync(process.execPath, ['--import', 'tsx', 'src/preview/runPreviewAudit.ts'], {
    env: { ...process.env, PREVIEW_BASE_URL: 'http://127.0.0.1:4173', PREVIEW_AUDIT_PATH: auditPath },
    stdio: 'pipe',
    timeout: 60_000,
  });
  const report = JSON.parse(readFileSync(auditPath, 'utf8'));
  expect(report.status).toBe(200);
  expect(report.trace.events).toBeGreaterThan(100);
  expect(readFileSync(join(dir, 'preview-trace.json'), 'utf8').length).toBeGreaterThan(1000);
});
