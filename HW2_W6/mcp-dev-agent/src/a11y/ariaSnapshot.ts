import type { A11yViolation } from './types.js';

export interface AriaNode {
  role: string;
  name: string | null;
  attributes: Record<string, string>;
  depth: number;
}

// - role "name" [attr=value] [flag]: trailing text
const LINE = /^(\s*)- ([a-z][a-z-]*)(?: "((?:[^"\\]|\\.)*)")?((?: \[[^\]]*\])*)(?::.*)?$/;

/** Parses Playwright's YAML-like `ariaSnapshot()` output into a flat list of nodes. */
export function parseAriaSnapshot(snapshot: string): AriaNode[] {
  const nodes: AriaNode[] = [];
  for (const raw of snapshot.split(/\r?\n/)) {
    const match = LINE.exec(raw);
    if (!match) continue;
    const [, indent = '', role = '', name, attrs = ''] = match;
    if (role === 'text') continue;
    const attributes: Record<string, string> = {};
    for (const [, key = '', value = 'true'] of attrs.matchAll(/\[([^=\]]+)(?:=([^\]]*))?\]/g)) {
      attributes[key] = value;
    }
    nodes.push({
      role,
      name: name === undefined ? null : name.replace(/\\"/g, '"'),
      attributes,
      depth: indent.length / 2,
    });
  }
  return nodes;
}

const FORM_ROLES = new Set(['textbox', 'searchbox', 'checkbox', 'radio', 'combobox', 'listbox', 'slider', 'spinbutton', 'switch']);

const hasName = (node: AriaNode) => node.name !== null && node.name.trim() !== '';

/** Accessibility-tree rules: missing accessible names, missing h1, skipped heading levels, missing main. */
export function violationsFromAriaTree(nodes: AriaNode[]): A11yViolation[] {
  const violations: A11yViolation[] = [];
  const counts = new Map<string, number>();
  const label = (role: string) => {
    const n = (counts.get(role) ?? 0) + 1;
    counts.set(role, n);
    return `${role} #${n}`;
  };

  let previousLevel = 0;
  let sawH1 = false;
  let sawMain = false;

  for (const node of nodes) {
    const target = label(node.role);
    if (node.role === 'main') sawMain = true;

    if (node.role === 'button' && !hasName(node)) {
      violations.push({ rule: 'button-name', wcag: '4.1.2', impact: 'critical', target, message: 'Button has no accessible name (add text or aria-label)' });
    } else if (node.role === 'link' && !hasName(node)) {
      violations.push({ rule: 'link-name', wcag: '2.4.4', impact: 'serious', target, message: 'Link has no accessible name' });
    } else if (node.role === 'img' && !hasName(node)) {
      violations.push({ rule: 'image-alt', wcag: '1.1.1', impact: 'critical', target, message: 'Image has no text alternative (alt="" if decorative)' });
    } else if (FORM_ROLES.has(node.role) && !hasName(node)) {
      violations.push({ rule: 'label', wcag: '1.3.1', impact: 'critical', target, message: `${node.role} has no label (use <label htmlFor> or aria-label)` });
    } else if (node.role === 'heading') {
      const level = Number(node.attributes.level ?? 0);
      if (level === 1) sawH1 = true;
      if (!hasName(node)) {
        violations.push({ rule: 'empty-heading', wcag: '1.3.1', impact: 'moderate', target, message: 'Heading is empty' });
      }
      if (level > 0 && previousLevel > 0 && level > previousLevel + 1) {
        violations.push({
          rule: 'heading-order',
          wcag: '1.3.1',
          impact: 'moderate',
          target: `${target} "${node.name ?? ''}"`,
          message: `Heading level jumps from h${previousLevel} to h${level}`,
        });
      }
      if (level > 0) previousLevel = level;
    }
  }

  if (!sawH1) violations.push({ rule: 'page-has-heading-one', wcag: 'best-practice', impact: 'moderate', target: 'document', message: 'Page has no level-1 heading' });
  if (!sawMain) violations.push({ rule: 'landmark-one-main', wcag: '1.3.1', impact: 'moderate', target: 'document', message: 'Page has no <main> landmark' });
  return violations;
}

export interface DomFacts {
  lang: string;
  title: string;
  smallTargets: Array<{ element: string; width: number; height: number }>;
  clickableNonInteractive: string[];
}

/** Rules that need the DOM rather than the accessibility tree. */
export function violationsFromDom(facts: DomFacts): A11yViolation[] {
  const violations: A11yViolation[] = [];
  if (!facts.lang.trim()) {
    violations.push({ rule: 'html-has-lang', wcag: '3.1.1', impact: 'serious', target: 'html', message: '<html> has no lang attribute' });
  }
  if (!facts.title.trim()) {
    violations.push({ rule: 'document-title', wcag: '2.4.2', impact: 'serious', target: 'title', message: 'Document has no <title>' });
  }
  for (const t of facts.smallTargets) {
    violations.push({
      rule: 'target-size',
      wcag: '2.5.8',
      impact: 'serious',
      target: t.element,
      message: `Target is ${t.width}×${t.height}px and too close to another target (WCAG 2.2 needs 24×24px or 24px spacing)`,
    });
  }
  for (const el of facts.clickableNonInteractive) {
    violations.push({
      rule: 'clickable-non-interactive',
      wcag: '2.1.1',
      impact: 'serious',
      target: el,
      message: 'Element looks clickable (pointer cursor / onclick) but is not a button or link: keyboard users cannot reach it',
    });
  }
  return violations;
}