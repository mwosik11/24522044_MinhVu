import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';

const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-e2e', '.git', 'playwright-report', 'test-results', '.lighthouse', 'coverage']);
const TEXT_EXT = /\.(ts|tsx|js|mjs|cjs|json|md|yml|yaml|html|css|txt|env|example|toml)$|(^|\/)\.env(\..+)?$/;
const MAX_FILE_BYTES = 512 * 1024;

/** Read-only view of the capstone repository. Every path is resolved and must stay inside the root. */
export class Workspace {
  private constructor(readonly root: string) {}

  static async open(root: string): Promise<Workspace> {
    const resolved = await realpath(path.resolve(root));
    if (!(await stat(resolved)).isDirectory()) throw new Error(`Audit root is not a directory: ${root}`);
    return new Workspace(resolved);
  }

  /** Rejects absolute paths, `..` escapes and symlinks that resolve outside the root. */
  async resolve(relative: string): Promise<string> {
    if (path.isAbsolute(relative)) throw new Error('Use a path relative to the audit root');
    const candidate = path.resolve(this.root, relative);
    const real = await realpath(candidate);
    const inside = path.relative(this.root, real);
    if (inside.startsWith('..') || path.isAbsolute(inside)) throw new Error('Path escapes the audit root');
    return real;
  }

  /** Text files under `relative`, skipping build output and dependencies. */
  async *textFiles(relative = '.'): AsyncGenerator<{ file: string; content: string }> {
    const start = await this.resolve(relative);
    const stack = [start];
    while (stack.length > 0) {
      const dir = stack.pop() as string;
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!SKIP_DIRS.has(entry.name)) stack.push(full);
          continue;
        }
        if (!entry.isFile() || !TEXT_EXT.test(entry.name)) continue;
        if ((await stat(full)).size > MAX_FILE_BYTES) continue;
        yield { file: path.relative(this.root, full).split(path.sep).join('/'), content: await readFile(full, 'utf8') };
      }
    }
  }
}

export interface Finding { rule: string; severity: 'critical' | 'high' | 'medium' | 'low'; file: string; line: number; detail: string }

export function lineOf(content: string, index: number): number {
  return content.slice(0, index).split('\n').length;
}
