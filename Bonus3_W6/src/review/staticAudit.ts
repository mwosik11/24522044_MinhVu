export interface StaticFinding {
  severity: 'critical' | 'high' | 'medium' | 'low';
  file: string;
  /** Line number in the NEW version of the file, computed from the unified-diff hunk header. */
  line: number | null;
  rule: string;
  detail: string;
}

const RULES: Array<{ pattern: RegExp; severity: StaticFinding['severity']; rule: string; detail: string }> = [
  { pattern: /dangerouslySetInnerHTML|\binnerHTML\s*=/i, severity: 'high', rule: 'UNSAFE_HTML_SINK', detail: 'Potential unsafe HTML sink. Verify untrusted content is sanitized or rendered as text.' },
  { pattern: /import\.meta\.env\.[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PRIVATE_KEY)/i, severity: 'high', rule: 'CLIENT_BUNDLED_SECRET', detail: 'A secret-named variable is read through import.meta.env, which Vite inlines into the public bundle.' },
  { pattern: /process\.env\.[A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PRIVATE_KEY|API_KEY)/i, severity: 'low', rule: 'SECRET_ENV_REFERENCE', detail: 'Secret-named environment variable referenced; confirm this file only runs server-side.' },
  { pattern: /\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{20,}\b|\bAIza[0-9A-Za-z_-]{35}\b/, severity: 'critical', rule: 'HARDCODED_CREDENTIAL', detail: 'A token-shaped credential appears in added source. Revoke/rotate it and remove it from repository history.' },
  { pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, severity: 'critical', rule: 'PRIVATE_KEY_LITERAL', detail: 'Private key material appears in a diff. Revoke/rotate it and remove it from history.' },
  { pattern: /\beval\s*\(|new Function\s*\(/, severity: 'high', rule: 'DYNAMIC_CODE_EXECUTION', detail: 'eval/new Function executes strings as code and is blocked by a strict CSP.' },
  { pattern: /ReactDOM\.render\s*\(/, severity: 'high', rule: 'LEGACY_REACT_MOUNT', detail: 'Legacy ReactDOM.render is removed in React 19; use createRoot.' },
  { pattern: /gridfs-stream|multer-gridfs-storage/i, severity: 'high', rule: 'RETIRED_GRIDFS', detail: 'Retired GridFS dependency/pattern; use signed direct object storage upload.' },
  { pattern: /https?:\/\/[^\s'"`]+\.herokuapp\.com/i, severity: 'high', rule: 'DEAD_HEROKU_ENDPOINT', detail: 'Legacy Heroku app endpoint detected; replace it with a maintained and verified API origin.' },
  { pattern: /firebase\.initializeApp\s*\(|firebase\.auth\s*\(/i, severity: 'medium', rule: 'FIREBASE_V8_NAMESPACE', detail: 'Legacy Firebase namespaced API detected; use the modular Firebase SDK.' },
  { pattern: /\bconsole\.log\s*\(/, severity: 'low', rule: 'DEBUG_LOGGING', detail: 'console.log left in changed code; on a stdio MCP server it would also corrupt the protocol stream.' },
  { pattern: /<img\b(?![^>]*\balt=)[^>]*>/i, severity: 'medium', rule: 'IMG_WITHOUT_ALT', detail: 'Image without alt text (WCAG 1.1.1).' },
];

const SEVERITY_ORDER: Record<StaticFinding['severity'], number> = { critical: 0, high: 1, medium: 2, low: 3 };

/** Added lines of a unified diff with their line number in the new file. */
export function addedLines(patch: string): Array<{ line: number; text: string }> {
  const result: Array<{ line: number; text: string }> = [];
  let next: number | null = null;
  for (const raw of patch.split(/\r?\n/)) {
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
    if (hunk) { next = Number(hunk[1]); continue; }
    if (raw.startsWith('+++') || raw.startsWith('---')) continue;
    if (raw.startsWith('+')) { result.push({ line: next ?? 0, text: raw.slice(1) }); if (next !== null) next += 1; }
    else if (raw.startsWith('-') || raw.startsWith('\\')) continue;
    else if (next !== null) next += 1; // context line
  }
  return result;
}

/** Deterministic, read-only checks on ADDED lines only. One finding per rule per line, worst first. */
export function auditDiffs(files: Array<{ filename: string; patch?: string }>): StaticFinding[] {
  const findings: StaticFinding[] = [];
  for (const file of files) {
    for (const { line, text } of addedLines(file.patch ?? '')) {
      for (const rule of RULES) {
        if (rule.pattern.test(text)) {
          findings.push({ severity: rule.severity, file: file.filename, line: line || null, rule: rule.rule, detail: rule.detail });
        }
      }
    }
  }
  return findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}
