import { assertAllowedUrl } from './net.js';

export interface A11yViolation { id: string; impact: string | null; help: string; nodes: number }

/** Headless Chromium + axe-core (WCAG 2.0/2.1/2.2 A & AA tags). Read-only: it only loads the page. */
export async function auditA11y(pageUrl: string, allowedHosts: readonly string[], executablePath?: string): Promise<{ url: string; violations: A11yViolation[]; passes: number }> {
  const url = assertAllowedUrl(pageUrl, allowedHosts);
  const [{ chromium }, { AxeBuilder }] = await Promise.all([import('playwright'), import('@axe-core/playwright')]);
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    const page = await browser.newPage();
    await page.goto(url.toString(), { waitUntil: 'networkidle', timeout: 30_000 });
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    return {
      url: url.toString(),
      violations: result.violations.map((v) => ({ id: v.id, impact: v.impact ?? null, help: v.help, nodes: v.nodes.length })),
      passes: result.passes.length
    };
  } finally {
    await browser.close();
  }
}
