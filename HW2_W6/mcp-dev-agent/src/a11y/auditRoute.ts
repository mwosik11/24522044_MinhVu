import { chromium, type Browser } from 'playwright';
import { parseAriaSnapshot, violationsFromAriaTree, violationsFromDom, type DomFacts } from './ariaSnapshot.js';
import { IMPACT_ORDER, type A11yViolation, type Impact } from './types.js';

export class UrlNotAllowedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UrlNotAllowedError';
  }
}

const normalizeHost = (host: string) => host.toLowerCase().replace(/^\[|\]$/g, '');

/**
 * SSRF guard: the agent decides which URL to audit, and it can be prompt-injected.
 * Only http(s) URLs on explicitly allowed hosts (localhost by default) may be opened.
 */
export function assertAllowedUrl(raw: string, allowedHosts: string[]): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UrlNotAllowedError(`Not a valid URL: ${raw}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UrlNotAllowedError(`Only http(s) URLs can be audited, got ${url.protocol}`);
  }
  const allowed = allowedHosts.map(normalizeHost);
  if (!allowed.includes(normalizeHost(url.hostname))) {
    throw new UrlNotAllowedError(`Host "${url.hostname}" is not in AUDIT_ALLOWED_HOSTS (${allowedHosts.join(', ')})`);
  }
  return url;
}

export interface RouteAudit extends Record<string, unknown> {
  url: string;
  title: string;
  violationCount: number;
  byImpact: Record<Impact, number>;
  violations: A11yViolation[];
  /** Accessibility tree as seen by assistive tech (truncated for the LLM context) */
  ariaSnapshot: string;
}

export interface AuditOptions {
  allowedHosts: string[];
  executablePath?: string | undefined;
  timeoutMs?: number;
  /** Injectable for tests */
  launch?: () => Promise<Browser>;
}

const SNAPSHOT_LIMIT = 4000;

/**
 * Runs inside the page. Kept as plain JavaScript text on purpose: TypeScript/esbuild may
 * inject helpers (e.g. `__name(...)`) into compiled functions, and those helpers do not exist
 * in the browser, so `page.evaluate(someTsFunction)` crashes with "__name is not defined".
 */
export const DOM_FACTS_SCRIPT = `(() => {
  const interactive = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';
  const describe = (el) => {
    const id = el.id ? '#' + el.id : '';
    const cls = el.classList.length ? '.' + Array.from(el.classList).slice(0, 2).join('.') : '';
    const text = (el.textContent || '').trim().slice(0, 30);
    return '<' + el.tagName.toLowerCase() + id + cls + '>' + (text ? ' "' + text + '"' : '');
  };
  // WCAG 2.5.8: a target under 24x24 still passes when a 24px-diameter circle centred on it
  // intersects no other target and no other undersized target's circle (spacing exception).
  const targets = Array.from(document.querySelectorAll(interactive))
    .map((el) => ({ el, rect: el.getBoundingClientRect() }))
    .filter(({ el, rect }) => rect.width > 0 && rect.height > 0 && !(el.tagName === 'A' && getComputedStyle(el).display === 'inline'));
  const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const isSmall = (r) => r.width < 24 || r.height < 24;
  const circleHitsRect = (c, r) => {
    const dx = c.x - Math.max(r.left, Math.min(c.x, r.right));
    const dy = c.y - Math.max(r.top, Math.min(c.y, r.bottom));
    return dx * dx + dy * dy < 144;
  };
  const smallTargets = targets
    .filter((t) => isSmall(t.rect))
    .filter((t) => {
      const c = center(t.rect);
      return targets.some((o) => {
        if (o === t || o.el.contains(t.el) || t.el.contains(o.el)) return false;
        if (circleHitsRect(c, o.rect)) return true;
        if (!isSmall(o.rect)) return false;
        const oc = center(o.rect);
        return Math.hypot(c.x - oc.x, c.y - oc.y) < 24;
      });
    })
    .map(({ el, rect }) => ({ element: describe(el), width: Math.round(rect.width), height: Math.round(rect.height) }));
  const clickableNonInteractive = Array.from(document.querySelectorAll('body *'))
    .filter((el) => {
      if (el.closest(interactive) || el.closest('label, summary')) return false;
      const looksClickable = el.hasAttribute('onclick') || getComputedStyle(el).cursor === 'pointer';
      const parentAlsoClickable = el.parentElement ? getComputedStyle(el.parentElement).cursor === 'pointer' : false;
      return looksClickable && !parentAlsoClickable;
    })
    .slice(0, 20)
    .map(describe);
  return { lang: document.documentElement.lang, title: document.title, smallTargets, clickableNonInteractive };
})()`;

/** Opens a page in headless Chromium and audits its accessibility tree + DOM. */
export async function auditRoute(rawUrl: string, options: AuditOptions): Promise<RouteAudit> {
  const url = assertAllowedUrl(rawUrl, options.allowedHosts);
  const browser = options.launch
    ? await options.launch()
    : await chromium.launch({ headless: true, ...(options.executablePath ? { executablePath: options.executablePath } : {}) });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    // Every request — navigation, redirects, scripts, images — must stay on allowed hosts
    await page.route('**/*', (route) => {
      try {
        assertAllowedUrl(route.request().url(), options.allowedHosts);
        return route.continue();
      } catch {
        return route.abort('blockedbyclient');
      }
    });

    const response = await page.goto(url.href, { waitUntil: 'load', timeout: options.timeoutMs ?? 15_000 });
    if (!response) throw new Error(`No response from ${url.href}`);
    if (response.status() >= 400) throw new Error(`${url.href} answered HTTP ${response.status()}`);

    const snapshot = await page.locator('body').ariaSnapshot();
    const facts = (await page.evaluate(DOM_FACTS_SCRIPT)) as DomFacts;

    const violations = [...violationsFromAriaTree(parseAriaSnapshot(snapshot)), ...violationsFromDom(facts)].sort(
      (a, b) => IMPACT_ORDER[a.impact] - IMPACT_ORDER[b.impact],
    );
    const byImpact: Record<Impact, number> = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    for (const v of violations) byImpact[v.impact] += 1;

    return {
      url: page.url(),
      title: facts.title,
      violationCount: violations.length,
      byImpact,
      violations,
      ariaSnapshot: snapshot.length > SNAPSHOT_LIMIT ? `${snapshot.slice(0, SNAPSHOT_LIMIT)}\n… (truncated)` : snapshot,
    };
  } finally {
    await browser.close();
  }
}