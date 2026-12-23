import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');

/** Every directory under src with the files whose names (without extension) collide ignoring case. */
function caseCollisions(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const byStem = new Map<string, Set<string>>();
  for (const entry of entries.filter((e) => e.isFile())) {
    const stem = entry.name.split('.')[0] ?? entry.name;
    const key = stem.toLowerCase();
    byStem.set(key, (byStem.get(key) ?? new Set()).add(stem));
  }
  const here = [...byStem.values()].filter((stems) => stems.size > 1).map((stems) => `${path.relative(SRC, dir) || '.'}: ${[...stems].join(' / ')}`);
  return [...here, ...entries.filter((e) => e.isDirectory()).flatMap((e) => caseCollisions(path.join(dir, e.name)))];
}

describe('source file names', () => {
  // macOS and Windows file systems ignore case: `./EvidenceForm` resolved to `evidenceForm.ts` (tried before .tsx)
  // on the student's Mac while Linux CI resolved `EvidenceForm.tsx`. Names that differ only in case are banned.
  it('no two files in one folder differ only in letter case', () => {
    expect(caseCollisions(SRC)).toEqual([]);
  });
});
