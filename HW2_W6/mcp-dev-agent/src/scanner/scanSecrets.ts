import path from 'node:path';
import { AST_EXTENSIONS, findHardcodedCredentials } from './astSecrets.js';
import { inspectEnvFile, isEnvFile } from './envFiles.js';
import { lineAndColumn, readTextFile, walkFiles } from './fileWalker.js';
import { mask } from './mask.js';
import { SECRET_RULES } from './secretRules.js';
import { SEVERITY_ORDER, type Finding, type Severity } from './types.js';
import type { Workspace } from '../lib/workspace.js';

export interface ScanReport extends Record<string, unknown> {
  root: string;
  scannedFiles: number;
  truncated: boolean;
  findings: Finding[];
  summary: Record<Severity, number>;
}

function regexFindings(relative: string, text: string): Finding[] {
  const findings: Finding[] = [];
  const claimed: Array<[number, number]> = [];
  for (const rule of SECRET_RULES) {
    for (const match of text.matchAll(rule.pattern)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      // A more specific rule already reported this span
      if (claimed.some(([s, e]) => start < e && end > s)) continue;
      claimed.push([start, end]);
      const { line, column } = lineAndColumn(text, start);
      findings.push({
        rule: rule.id,
        severity: rule.severity,
        file: relative,
        line,
        column,
        message: rule.description,
        preview: mask(match[0]),
      });
    }
  }
  return findings;
}

/** Read-only scan of a workspace directory for leaked credentials. */
export async function scanSecrets(workspace: Workspace, dir = '.'): Promise<ScanReport> {
  const start = await workspace.resolve(dir);
  const { files, truncated } = await walkFiles(start);
  const findings: Finding[] = [];
  let scannedFiles = 0;

  for (const file of files) {
    const text = await readTextFile(file);
    if (text === null) continue;
    scannedFiles += 1;
    const relative = workspace.relative(file);
    const base = path.basename(file);

    findings.push(...regexFindings(relative, text));
    if (isEnvFile(base)) findings.push(...(await inspectEnvFile(workspace.root, file, relative, text)));
    if (AST_EXTENSIONS.has(path.extname(file))) {
      const ast = findHardcodedCredentials(file, relative, text).filter(
        // Skip AST hits already explained by a provider-format rule on the same line
        (f) => !findings.some((r) => r.file === f.file && r.line === f.line && r.rule !== 'heroku-endpoint'),
      );
      findings.push(...ast);
    }
  }

  findings.sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.file.localeCompare(b.file) || a.line - b.line,
  );
  const summary: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of findings) summary[f.severity] += 1;

  return { root: workspace.relative(start), scannedFiles, truncated, findings, summary };
}