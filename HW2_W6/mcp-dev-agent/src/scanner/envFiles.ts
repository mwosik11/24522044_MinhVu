import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import ignore from 'ignore';
import { isPlaceholder, mask, SECRET_NAME } from './mask.js';
import type { Finding } from './types.js';

const execFileAsync = promisify(execFile);

const TEMPLATE_SUFFIX = /\.(?:example|sample|template|dist|defaults)$/i;
const PUBLIC_PREFIX = /^(?:VITE_|NEXT_PUBLIC_|REACT_APP_|PUBLIC_|EXPO_PUBLIC_)/;

export function isEnvFile(basename: string): boolean {
  return basename === '.env' || basename.startsWith('.env.');
}

export function isEnvTemplate(basename: string): boolean {
  return TEMPLATE_SUFFIX.test(basename);
}

export interface EnvEntry {
  key: string;
  value: string;
  line: number;
}

export function parseEnv(text: string): EnvEntry[] {
  const entries: EnvEntry[] = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (!line || line.startsWith('#')) return;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(.*)$/.exec(line);
    if (!match) return;
    const value = (match[2] ?? '').replace(/\s+#.*$/, '').replace(/^(['"])(.*)\1$/, '$2');
    entries.push({ key: match[1] as string, value, line: index + 1 });
  });
  return entries;
}

/** True when any .gitignore between the workspace root and the file ignores it. */
export async function isGitIgnored(root: string, file: string): Promise<boolean> {
  const relFromRoot = path.relative(root, file);
  const segments = path.dirname(relFromRoot).split(path.sep).filter((s) => s && s !== '.');
  const dirs = [root, ...segments.map((_, i) => path.join(root, ...segments.slice(0, i + 1)))];

  for (const dir of dirs) {
    const content = await readFile(path.join(dir, '.gitignore'), 'utf8').catch(() => null);
    if (content === null) continue;
    const rel = path.relative(dir, file).split(path.sep).join('/');
    if (ignore().add(content).ignores(rel)) return true;
  }
  return false;
}

/** True when git already tracks the file (it was committed). Unknown → false. */
export async function isTrackedByGit(root: string, file: string): Promise<boolean> {
  try {
    await execFileAsync('git', ['-C', root, 'ls-files', '--error-unmatch', '--', file], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks one .env-style file:
 *  - real .env committed to git              → critical
 *  - real .env not covered by .gitignore     → high (one `git add .` away from a leak)
 *  - template (.env.example) with a real-looking secret value → high
 *  - VITE_/NEXT_PUBLIC_… variable named like a secret → high (bundled into the browser)
 */
export async function inspectEnvFile(root: string, file: string, relative: string, text: string): Promise<Finding[]> {
  const base = path.basename(file);
  const template = isEnvTemplate(base);
  const entries = parseEnv(text);
  const findings: Finding[] = [];

  if (!template) {
    if (await isTrackedByGit(root, file)) {
      findings.push({
        rule: 'committed-env-file',
        severity: 'critical',
        file: relative,
        line: 1,
        column: 1,
        message: 'This env file is tracked by git: remove it from history and rotate every key in it',
        preview: `${entries.length} variable(s)`,
      });
    } else if (!(await isGitIgnored(root, file))) {
      findings.push({
        rule: 'unignored-env-file',
        severity: 'high',
        file: relative,
        line: 1,
        column: 1,
        message: 'Env file is not covered by .gitignore: add ".env" and ".env.*" (with "!.env.example")',
        preview: `${entries.length} variable(s)`,
      });
    }
  }

  for (const entry of entries) {
    const secretName = SECRET_NAME.test(entry.key);
    if (PUBLIC_PREFIX.test(entry.key) && secretName && !isPlaceholder(entry.value)) {
      findings.push({
        rule: 'public-env-secret',
        severity: 'high',
        file: relative,
        line: entry.line,
        column: 1,
        message: `${entry.key} is exposed to the browser bundle by its public prefix but looks like a secret`,
        preview: `${entry.key}=${mask(entry.value)}`,
      });
    } else if (template && secretName && !isPlaceholder(entry.value)) {
      findings.push({
        rule: 'secret-in-env-template',
        severity: 'high',
        file: relative,
        line: entry.line,
        column: 1,
        message: `${base} is committed on purpose, but ${entry.key} holds a real-looking value: leave it empty`,
        preview: `${entry.key}=${mask(entry.value)}`,
      });
    }
  }
  return findings;
}