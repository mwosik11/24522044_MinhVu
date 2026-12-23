import type { StaticFinding } from './staticAudit.js';

/** Hidden marker so the publish job updates one sticky comment instead of adding a new one each run. */
export const REVIEW_MARKER = '<!-- bonus3-w6-ai-pr-review -->';

export interface PreviewSummary {
  url: string;
  status: number | null;
  issues: string[];
  consoleErrors: string[];
  webVitals: { lcpMs: number | null; cls: number; inpMs: number | null };
  trace: { file: string; events: number } | null;
}

export interface ReviewReportInput {
  owner: string;
  repo: string;
  pullNumber: number;
  headSha?: string;
  findings: StaticFinding[];
  filesWithIncompleteEvidence: string[];
  checks: Array<{ name: string; status: string; conclusion: string | null }>;
  preview: PreviewSummary | null;
  /** Gemini narrative; null when no key is configured or the model call failed. */
  modelReview: string | null;
  modelNote?: string;
  generatedAt?: Date;
}

/** Cell-safe text: no pipes or newlines can break the table, no HTML can render. */
export function cell(value: string): string {
  return value.replaceAll('\u0000', '').replace(/[|]/g, '\\|').replace(/[<>]/g, (c) => (c === '<' ? '&lt;' : '&gt;')).replace(/\r?\n/g, ' ').slice(0, 300);
}

const ICON: Record<StaticFinding['severity'], string> = { critical: '🔴 Critical', high: '🟠 High', medium: '🟡 Medium', low: '⚪ Low' };

// Core Web Vitals "good" thresholds (web.dev): LCP ≤ 2500 ms, INP ≤ 200 ms, CLS ≤ 0.1
function vital(value: number | null, good: number, unit: string, digits = 0): string {
  if (value === null) return 'n/a';
  return `${value.toFixed(digits)}${unit} ${value <= good ? '✅' : '⚠️ regression'}`;
}

export function renderReviewMarkdown(input: ReviewReportInput): string {
  const generatedAt = input.generatedAt ?? new Date();
  const lines: string[] = [
    REVIEW_MARKER,
    `# 🤖 AI Pull Request Review — ${input.owner}/${input.repo}#${input.pullNumber}`,
    '',
    `Generated ${generatedAt.toISOString()}${input.headSha ? ` for \`${input.headSha.slice(0, 12)}\`` : ''} · advisory only, produced from read-only repository data.`,
    '',
    '## Static findings (deterministic)',
    '',
  ];

  if (input.findings.length === 0) {
    lines.push('No rule matched on added lines.');
  } else {
    lines.push('| Severity | File:Line | Rule | Detail |', '|---|---|---|---|');
    for (const f of input.findings.slice(0, 100)) {
      lines.push(`| ${ICON[f.severity]} | \`${cell(f.file)}${f.line ? `:${f.line}` : ''}\` | ${f.rule} | ${cell(f.detail)} |`);
    }
    if (input.findings.length > 100) lines.push('', `…and ${input.findings.length - 100} more.`);
  }
  if (input.filesWithIncompleteEvidence.length > 0) {
    lines.push('', `> ⚠️ Not fully audited (patch truncated or not returned by GitHub): ${input.filesWithIncompleteEvidence.slice(0, 20).map((f) => `\`${cell(f)}\``).join(', ')}`);
  }

  lines.push('', '## Checks', '');
  if (input.checks.length === 0) {
    lines.push('No check runs reported for the head commit.');
  } else {
    lines.push('| Check | Status | Conclusion |', '|---|---|---|');
    for (const c of input.checks.slice(0, 50)) lines.push(`| ${cell(c.name)} | ${cell(c.status)} | ${c.conclusion ? cell(c.conclusion) : '—'} |`);
  }

  lines.push('', '## Preview (Playwright + Chrome DevTools trace)', '');
  if (!input.preview) {
    lines.push('No preview audit artifact was available for this commit.');
  } else {
    const p = input.preview;
    lines.push(
      '| Metric | Value |', '|---|---|',
      `| HTTP status | ${p.status ?? 'n/a'} |`,
      `| LCP | ${vital(p.webVitals.lcpMs, 2500, ' ms')} |`,
      `| INP | ${vital(p.webVitals.inpMs, 200, ' ms')} |`,
      `| CLS | ${vital(p.webVitals.cls, 0.1, '', 3)} |`,
      `| Accessibility issues | ${p.issues.length ? cell(p.issues.join('; ')) : 'none detected'} |`,
      `| Console errors | ${p.consoleErrors.length} |`,
      `| DevTools trace | ${p.trace ? `\`${cell(p.trace.file)}\` (${p.trace.events} events)` : 'not captured'} |`,
    );
  }

  lines.push('', '## Gemini review', '');
  if (input.modelReview) {
    lines.push(input.modelReview.replaceAll('\u0000', '').replaceAll(REVIEW_MARKER, '').slice(0, 35_000));
  } else {
    lines.push(`_${input.modelNote ?? 'Model narrative unavailable.'}_ The deterministic sections above are complete on their own.`);
  }

  lines.push(
    '',
    '---',
    '### ✋ Human maintainer sign-off required',
    '- [ ] Findings reviewed by a maintainer',
    '- [ ] Preview and Web Vitals checked',
    '',
    'This bot has read-only access: it cannot approve, push, update branches or merge. Branch protection on `main` requires an approving review from a human maintainer.',
    '',
  );
  return lines.join('\n');
}
