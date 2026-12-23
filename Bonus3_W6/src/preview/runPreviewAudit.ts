import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

export interface PreviewAudit {
  url: string;
  checkedAt: string;
  title: string;
  status: number | null;
  accessibilitySnapshot: string;
  issues: string[];
  consoleErrors: string[];
  webVitals: { lcpMs: number | null; cls: number; inpMs: number | null };
  /** Chrome DevTools performance trace (open it in DevTools → Performance → Load profile). */
  trace: { file: string; events: number } | null;
}

export interface AuditOptions {
  /** Where to write the DevTools trace JSON; omit to skip tracing. */
  tracePath?: string;
  executablePath?: string;
}

/**
 * Headless Chromium audit of an ephemeral preview: ARIA snapshot, basic WCAG checks,
 * console errors, LCP / CLS via PerformanceObserver and INP from a real click/keyboard
 * interaction, plus a Chrome DevTools trace recorded around the whole page load.
 */
export async function auditPreview(url: string, options: AuditOptions = {}): Promise<PreviewAudit> {
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Preview URL must use HTTP or HTTPS.');
  const browser = await chromium.launch({ headless: true, ...(options.executablePath ? { executablePath: options.executablePath } : {}) });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  const consoleErrors: string[] = [];
  page.on('console', (message) => {
    // "Failed to load resource" duplicates the response listener below, which also names the URL.
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource') && consoleErrors.length < 50) consoleErrors.push(message.text().slice(0, 500));
  });
  // Name the failing URL: Chrome's console message for a 404 does not include it.
  page.on('response', (response) => {
    if (response.status() >= 400 && consoleErrors.length < 50) consoleErrors.push(`HTTP ${response.status()} ${response.url()}`.slice(0, 500));
  });
  page.on('pageerror', (error) => {
    if (consoleErrors.length < 50) consoleErrors.push(`Uncaught: ${error.message}`.slice(0, 500));
  });
  await page.addInitScript(() => {
    const metrics = { lcpMs: null as number | null, cls: 0, inpMs: null as number | null };
    (window as Window & { __s3tVitals?: typeof metrics }).__s3tVitals = metrics;
    try {
      new PerformanceObserver((list) => {
        const latest = list.getEntries().at(-1);
        if (latest) metrics.lcpMs = latest.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch { /* unsupported */ }
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
          if (!shift.hadRecentInput) metrics.cls += shift.value ?? 0;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch { /* unsupported */ }
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as PerformanceEventTiming[]) {
          if (entry.interactionId > 0) metrics.inpMs = Math.max(metrics.inpMs ?? 0, entry.duration);
        }
      }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
    } catch { /* unsupported */ }
    try {
      // Event Timing only reports interactions >= 16 ms, so a fast page on a fast CI runner reported none
      // (INP "n/a"). The first-input entry is always reported and gives the measured floor.
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as PerformanceEventTiming[]) metrics.inpMs = Math.max(metrics.inpMs ?? 0, entry.duration);
      }).observe({ type: 'first-input', buffered: true });
    } catch { /* unsupported */ }
  });

  let status: number | null;
  let title: string;
  let accessibilitySnapshot: string;
  const issues: string[] = [];
  let webVitals: PreviewAudit['webVitals'];
  let trace: PreviewAudit['trace'] = null;
  try {
    if (options.tracePath) {
      await mkdir(dirname(options.tracePath), { recursive: true });
      await browser.startTracing(page, { path: options.tracePath, screenshots: false });
    }
    const response = await page.goto(url, { waitUntil: 'load', timeout: 20_000 });
    status = response?.status() ?? null;
    title = await page.title();

    // INP needs a real interaction: click the first visible button (or the body) and press a key.
    const button = page.getByRole('button').first();
    if (await button.isVisible().catch(() => false)) await button.click({ timeout: 2_000 }).catch(() => undefined);
    else await page.mouse.click(10, 10);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(800);

    accessibilitySnapshot = (await page.locator('body').ariaSnapshot()).slice(0, 30_000);
    // No named helpers inside page.evaluate: tsx/esbuild would wrap them in a `__name()` call
    // that does not exist in the browser ("ReferenceError: __name is not defined").
    const counts = await page.evaluate(() => ({
      unnamedButtons: [...document.querySelectorAll('button, [role=button]')].filter((b) => !(b.textContent?.trim() || b.getAttribute('aria-label') || b.getAttribute('aria-labelledby') || b.getAttribute('title'))).length,
      imagesWithoutAlt: document.querySelectorAll('img:not([alt])').length,
      unlabelledInputs: [...document.querySelectorAll('input:not([type=hidden]), select, textarea')].filter((i) => !(i.id && document.querySelector(`label[for="${i.id}"]`)) && !i.closest('label') && !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby')).length,
      missingLang: !document.documentElement.getAttribute('lang'),
    }));
    if (counts.unnamedButtons > 0) issues.push(`${counts.unnamedButtons} button(s) have no accessible name (WCAG 4.1.2).`);
    if (counts.imagesWithoutAlt > 0) issues.push(`${counts.imagesWithoutAlt} image(s) are missing an alt attribute (WCAG 1.1.1).`);
    if (counts.unlabelledInputs > 0) issues.push(`${counts.unlabelledInputs} form field(s) have no label (WCAG 3.3.2).`);
    if (counts.missingLang) issues.push('The <html> element has no lang attribute (WCAG 3.1.1).');
    if (status !== null && status >= 400) issues.push(`Preview returned HTTP ${status}.`);

    webVitals = await page.evaluate(() => (window as Window & { __s3tVitals?: PreviewAudit['webVitals'] }).__s3tVitals ?? { lcpMs: null, cls: 0, inpMs: null });
  } finally {
    if (options.tracePath) {
      await browser.stopTracing().catch(() => undefined);
      try {
        const json = JSON.parse(await readFile(options.tracePath, 'utf8')) as { traceEvents?: unknown[] } | unknown[];
        const events = Array.isArray(json) ? json.length : json.traceEvents?.length ?? 0;
        trace = { file: basename(options.tracePath), events };
      } catch {
        trace = null;
      }
    }
    await browser.close();
  }
  return { url, checkedAt: new Date().toISOString(), title, status, accessibilitySnapshot, issues, consoleErrors, webVitals, trace };
}

async function main() {
  const url = process.env.PREVIEW_BASE_URL;
  if (!url) throw new Error('Set PREVIEW_BASE_URL to the deployed/ephemeral preview URL before running preview:audit.');
  const path = resolve(process.cwd(), process.env.PREVIEW_AUDIT_PATH || 'artifacts/preview-audit.json');
  const report = await auditPreview(url, {
    tracePath: resolve(dirname(path), 'preview-trace.json'),
    ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {}),
  });
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(report, null, 2), 'utf8');
  console.error(`[preview] audit written to ${path}`);
  console.error(JSON.stringify({ status: report.status, issues: report.issues, consoleErrors: report.consoleErrors, webVitals: report.webVitals, trace: report.trace }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
