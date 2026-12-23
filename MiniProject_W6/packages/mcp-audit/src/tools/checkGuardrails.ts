import type { Finding, Workspace } from '../workspace.js';
import { lineOf } from '../workspace.js';

interface Rule { rule: string; severity: Finding['severity']; files: RegExp; regex: RegExp; detail: string }

/** Rubric integrity gates (slide 44) plus the capstone's own architectural rules. */
const RULES: Rule[] = [
  { rule: 'DEPRECATED_GRIDFS', severity: 'critical', files: /package\.json$|\.(ts|tsx|js)$/, regex: /gridfs-stream/g, detail: 'gridfs-stream is deprecated (−20 pts): use presigned R2 uploads.' },
  { rule: 'DEAD_HEROKU_URL', severity: 'critical', files: /\.(ts|tsx|js|json|md|ya?ml|html)$/, regex: /https?:\/\/[a-z0-9.-]*herokuapp\.com/gi, detail: 'Dead Heroku URL (−20 pts).' },
  { rule: 'RAM_MEDIA_UPLOAD', severity: 'high', files: /\.(ts|js)$|package\.json$/, regex: /\bmulter\b|memoryStorage\(/g, detail: 'Media bytes routed through the API (zero-RAM rule): use presigned uploads.' },
  { rule: 'EXPLICIT_ANY', severity: 'medium', files: /^(apps|packages)\/[^/]+\/src\/.*\.tsx?$/, regex: /:\s*any\b|\bas\s+any\b|<any>/g, detail: 'Explicit any under TypeScript strict mode.' },
  { rule: 'LEGACY_REACT_ROOT', severity: 'high', files: /\.(tsx|jsx|ts|js)$/, regex: /ReactDOM\.render\(/g, detail: 'Legacy ReactDOM.render: use React 19 createRoot.' },
  { rule: 'LEGACY_MCP_SDK', severity: 'medium', files: /package\.json$|\.(ts|js)$/, regex: /@modelcontextprotocol\/sdk\b/g, detail: 'MCP SDK v1: the capstone uses @modelcontextprotocol/server v2.' },
  { rule: 'UNGUARDED_MUTATION', severity: 'critical', files: /^apps\/api\/src\/routes\/.*\.ts$/, regex: /router\.(post|put|patch|delete)\(\s*'[^']+',(?!\s*requireAuth\b)/g, detail: 'Mutating route without the Firebase requireAuth guard.' },
  { rule: 'RAW_HTML_SINK', severity: 'high', files: /^apps\/web\/src\/.*\.(tsx|ts)$/, regex: /dangerouslySetInnerHTML|\.innerHTML\s*=/g, detail: 'Raw HTML sink (XSS).' }
];

// The rule definitions (this package, the ESLint ban list) necessarily name the banned patterns.
const SELF = /^packages\/mcp-audit\/|(^|\/)eslint\.config\.js$/;

export async function checkGuardrails(workspace: Workspace): Promise<{ findings: Finding[]; rulesChecked: string[] }> {
  const findings: Finding[] = [];
  for await (const { file, content } of workspace.textFiles('.')) {
    if (SELF.test(file) || file.endsWith('package-lock.json') || /(^|\/)(tests?|e2e)\//.test(file) || file.endsWith('.md')) continue;
    for (const rule of RULES) {
      if (!rule.files.test(file)) continue;
      for (const match of content.matchAll(rule.regex)) {
        findings.push({ rule: rule.rule, severity: rule.severity, file, line: lineOf(content, match.index), detail: rule.detail });
      }
    }
  }
  return { findings, rulesChecked: RULES.map((rule) => rule.rule) };
}
