// @vitest-environment node
// (pure file + math test: no DOM needed, and import.meta.url stays a file:// URL)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

// Resolved from this file, not from process.cwd(): works whichever folder vitest is started in.
const css = readFileSync(fileURLToPath(new URL('../src/index.css', import.meta.url)), 'utf8');
const tokens = Object.fromEntries([...css.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map(([, k, v]) => [k, (v as string).toLowerCase()]));
const t = (name: string): string => {
  const value = tokens[name];
  if (!value) throw new Error(`token --${name} missing from index.css`);
  return value;
};

describe('dark theme contrast (WCAG 2.2 AA / EAA)', () => {
  it('computes the reference ratio correctly', () => {
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 1);
    expect(contrast('#767676', '#ffffff')).toBeCloseTo(4.54, 1);
  });

  // Text: ≥ 4.5:1 (1.4.3)
  it.each([
    ['text', 'bg'],
    ['text', 'surface'],
    ['text', 'surface-2'],
    ['muted', 'bg'],
    ['muted', 'surface'],
    ['muted', 'surface-2'],
    ['accent', 'surface'],
    ['on-accent', 'accent'],
    ['error', 'surface'],
    ['success', 'surface'],
  ])('text --%s on --%s ≥ 4.5:1', (fg, bg) => {
    expect(contrast(t(fg), t(bg))).toBeGreaterThanOrEqual(4.5);
  });

  // Non-text UI: focus indicator and control boundaries ≥ 3:1 (1.4.11, 2.4.13).
  // The ring sits 3px OUTSIDE the control (outline-offset), so it is drawn over the page or card
  // background, never over the button fill: those are the pairs that matter.
  it.each([
    ['focus', 'bg'],
    ['focus', 'surface'],
    ['focus', 'surface-2'],
    ['border', 'surface'],
    ['border', 'bg'],
  ])('UI --%s against --%s ≥ 3:1', (fg, bg) => {
    expect(contrast(t(fg), t(bg))).toBeGreaterThanOrEqual(3);
  });
});