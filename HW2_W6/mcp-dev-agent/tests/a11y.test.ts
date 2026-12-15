import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { parseAriaSnapshot, violationsFromAriaTree, violationsFromDom } from '../src/a11y/ariaSnapshot.js';
import { analyzeJsx, syntaxErrors } from '../src/a11y/jsxA11y.js';
import { assertAllowedUrl, auditRoute, UrlNotAllowedError } from '../src/a11y/auditRoute.js';
import { startStaticServer } from '../scripts/staticServer.js';
import { chromiumPath, demoWorkspace } from './helpers.js';

describe('aria snapshot rules', () => {
  const snapshot = [
    '- banner:',
    '  - heading "Lab 6" [level=2]',
    '  - heading [level=4]',
    '- button',
    '- link',
    '- img',
    '- textbox',
    '- button "Save"',
    '- link "Docs":',
    '  - /url: /docs',
    '- text: plain text is ignored',
  ].join('\n');

  it('parses roles, names, attributes and depth', () => {
    const nodes = parseAriaSnapshot(snapshot);
    expect(nodes[1]).toMatchObject({ role: 'heading', name: 'Lab 6', attributes: { level: '2' }, depth: 1 });
    expect(nodes.some((n) => n.role === 'text')).toBe(false);
  });

  it('reports unnamed controls, heading problems and missing landmarks', () => {
    const rules = violationsFromAriaTree(parseAriaSnapshot(snapshot)).map((v) => v.rule);
    expect(rules).toEqual(
      expect.arrayContaining([
        'button-name',
        'link-name',
        'image-alt',
        'label',
        'empty-heading',
        'heading-order',
        'page-has-heading-one',
        'landmark-one-main',
      ]),
    );
    expect(rules.filter((r) => r === 'button-name')).toHaveLength(1); // "Save" is fine
  });

  it('a clean tree has no violations', () => {
    const clean = '- main:\n  - heading "Title" [level=1]\n  - button "Go"\n  - img "Chart of uploads"';
    expect(violationsFromAriaTree(parseAriaSnapshot(clean))).toEqual([]);
  });

  it('maps DOM facts to lang/title/target-size/keyboard rules', () => {
    const v = violationsFromDom({
      lang: '',
      title: ' ',
      smallTargets: [{ element: 'a.zoom', width: 16, height: 16 }],
      clickableNonInteractive: ['div.card'],
    });
    expect(v.map((x) => `${x.rule}:${x.wcag}`)).toEqual([
      'html-has-lang:3.1.1',
      'document-title:2.4.2',
      'target-size:2.5.8',
      'clickable-non-interactive:2.1.1',
    ]);
    expect(v[2]?.message).toContain('16×16px');
  });
});

describe('JSX a11y fixer', () => {
  async function evidenceCard() {
    const { root } = await demoWorkspace();
    return readFile(path.join(root, 'src/EvidenceCard.tsx'), 'utf8');
  }

  it('fixes mechanical issues and leaves judgement calls to a human', async () => {
    const { violations, fixed } = analyzeJsx('EvidenceCard.tsx', await evidenceCard());
    expect(violations.map((v) => `${v.rule}:${v.autoFixed ? 'fixed' : 'manual'}`)).toEqual([
      'image-alt:fixed',
      'clickable-non-interactive:fixed',
      'button-type:fixed',
      'button-name:manual',
      'label:manual',
      'tabindex-positive:fixed',
    ]);
    expect(fixed).toContain('alt=""');
    expect(fixed).toContain('<button type="button" className="verify"');
    expect(fixed).not.toMatch(/<div[^>]*onClick/);
    expect(fixed).toContain('tabIndex={0}');
    expect(syntaxErrors('EvidenceCard.tsx', fixed)).toEqual([]);
  });

  it('is idempotent: a second pass changes nothing', async () => {
    const once = analyzeJsx('EvidenceCard.tsx', await evidenceCard()).fixed;
    const twice = analyzeJsx('EvidenceCard.tsx', once);
    expect(twice.fixed).toBe(once);
    expect(twice.violations.every((v) => !v.autoFixed)).toBe(true);
  });

  it('turns an <a> without href into a button and keeps real links', () => {
    const src = 'export const A = () => (<p><a onClick={go}>Go</a><a href="/x">X</a></p>);';
    const { fixed } = analyzeJsx('a.tsx', src);
    expect(fixed).toContain('<button type="button" onClick={go}>Go</button>');
    expect(fixed).toContain('<a href="/x">X</a>');
  });

  it('detects syntax errors', () => {
    expect(syntaxErrors('bad.tsx', 'export const X = () => <div>;')).not.toEqual([]);
  });
});

describe('SSRF guard', () => {
  const hosts = ['localhost', '127.0.0.1', '[::1]'];
  it.each([
    'http://127.0.0.1:4173/',
    'http://localhost/a',
    'http://[::1]:3000/',
  ])('allows %s', (url) => expect(assertAllowedUrl(url, hosts).href).toBeTruthy());

  it.each([
    'http://169.254.169.254/latest/meta-data/',
    'https://example.com/',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'not a url',
  ])('blocks %s', (url) => expect(() => assertAllowedUrl(url, hosts)).toThrow(UrlNotAllowedError));
});

const chrome = chromiumPath();

describe.skipIf(!chrome)('auditRoute in a real browser', () => {
  let server: Server;
  let base: string;

  beforeAll(async () => {
    const { root } = await demoWorkspace();
    const started = await startStaticServer(path.join(root, 'public'));
    server = started.server;
    base = started.url;
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it('finds the planted WCAG violations on the broken page', async () => {
    const audit = await auditRoute(`${base}/index.html`, { allowedHosts: ['127.0.0.1'], executablePath: chrome });
    const rules = new Set(audit.violations.map((v) => v.rule));
    for (const rule of [
      'html-has-lang',
      'document-title',
      'image-alt',
      'button-name',
      'label',
      'heading-order',
      'landmark-one-main',
      'target-size',
      'clickable-non-interactive',
    ]) {
      expect(rules, rule).toContain(rule);
    }
    expect(audit.violationCount).toBe(audit.violations.length);
    expect(audit.ariaSnapshot.length).toBeLessThanOrEqual(4000 + 20);
  });

  it('reports zero violations on the fixed page', async () => {
    const audit = await auditRoute(`${base}/fixed.html`, { allowedHosts: ['127.0.0.1'], executablePath: chrome });
    expect(audit.violations).toEqual([]);
    expect(audit.title).toBeTruthy();
  });

  it('fails clearly on HTTP errors', async () => {
    await expect(
      auditRoute(`${base}/missing.html`, { allowedHosts: ['127.0.0.1'], executablePath: chrome }),
    ).rejects.toThrow(/404/);
  });
});