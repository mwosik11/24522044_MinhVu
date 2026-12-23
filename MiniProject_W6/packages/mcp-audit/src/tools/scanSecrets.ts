import type { Finding, Workspace } from '../workspace.js';
import { lineOf } from '../workspace.js';

const PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: 'AWS_ACCESS_KEY', regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { rule: 'GITHUB_TOKEN', regex: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g },
  { rule: 'GOOGLE_API_KEY', regex: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { rule: 'PRIVATE_KEY', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { rule: 'MONGODB_CREDENTIALS', regex: /mongodb(?:\+srv)?:\/\/[^\s:/@]+:[^\s@/]{6,}@/g },
  { rule: 'ASSIGNED_SECRET', regex: /\b[A-Z0-9_]*(?:SECRET|PASSWORD|PRIVATE_KEY|API_KEY|ACCESS_KEY(?:_ID)?)\s*[=:]\s*["']?[A-Za-z0-9/+_\-.]{16,}/g }
];

/** Values are never returned: only the first 4 characters and the length. */
export const mask = (value: string) => `${value.slice(0, 4)}…(${value.length} chars)`;

/** Committed `.env` files are a finding by themselves; only *.example templates are allowed. */
export async function scanSecrets(workspace: Workspace, relative = '.'): Promise<{ findings: Finding[]; filesScanned: number }> {
  const findings: Finding[] = [];
  let filesScanned = 0;
  for await (const { file, content } of workspace.textFiles(relative)) {
    filesScanned += 1;
    const isTemplate = /\.example$|\.md$/.test(file);
    if (/(^|\/)\.env(\.[^.]+)?$/.test(file) && !isTemplate) {
      // A local .env is supposed to hold secrets: report that it exists (it must be gitignored), never its content.
      findings.push({ rule: 'ENV_FILE_PRESENT', severity: 'high', file, line: 1, detail: 'A .env file exists in the tree: make sure it is gitignored and never committed.' });
      continue;
    }
    if (isTemplate) continue;
    for (const { rule, regex } of PATTERNS) {
      for (const match of content.matchAll(regex)) {
        findings.push({ rule, severity: rule === 'ASSIGNED_SECRET' ? 'high' : 'critical', file, line: lineOf(content, match.index), detail: `Possible secret ${mask(match[0])}` });
      }
    }
  }
  return { findings, filesScanned };
}
