import { open, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

export const SKIPPED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  '.turbo',
  '.vercel',
  '.cache',
  'playwright-report',
  'test-results',
]);

export const MAX_FILE_BYTES = 512 * 1024;

export interface WalkResult {
  files: string[];
  truncated: boolean;
}

/** Breadth-first list of regular files under `dir`, skipping build output and vendored code. */
export async function walkFiles(dir: string, limit = 5000): Promise<WalkResult> {
  const files: string[] = [];
  const queue = [dir];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    const entries = await readdir(current, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) queue.push(full);
      } else if (entry.isFile()) {
        files.push(full);
        if (files.length >= limit) return { files, truncated: true };
      }
      // Symlinks are not followed: they could point outside the workspace
    }
  }
  return { files, truncated: false };
}

/** Reads a text file, or returns null for binaries and oversized files. */
export async function readTextFile(file: string): Promise<string | null> {
  const info = await stat(file);
  if (info.size > MAX_FILE_BYTES) return null;
  const handle = await open(file, 'r');
  try {
    const buffer = await handle.readFile();
    const head = buffer.subarray(0, 8000);
    if (head.includes(0)) return null;
    return buffer.toString('utf8');
  } finally {
    await handle.close();
  }
}

export function lineAndColumn(text: string, index: number): { line: number; column: number } {
  let line = 1;
  let lastBreak = -1;
  for (let i = 0; i < index; i += 1) {
    if (text.charCodeAt(i) === 10) {
      line += 1;
      lastBreak = i;
    }
  }
  return { line, column: index - lastBreak };
}