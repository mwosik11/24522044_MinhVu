import { describe, expect, it } from 'vitest';
import { REVIEW_MARKER, cell, renderReviewMarkdown, type ReviewReportInput } from '../src/review/renderMarkdown.js';

const base: ReviewReportInput = {
  owner: 'uit-s3t', repo: 'web', pullNumber: 12, headSha: 'abc123def4567890',
  findings: [{ severity: 'high', file: 'src/App.tsx', line: 11, rule: 'UNSAFE_HTML_SINK', detail: 'Potential unsafe HTML sink.' }],
  filesWithIncompleteEvidence: ['big.bin'],
  checks: [{ name: 'Bonus 3 PR Checks', status: 'completed', conclusion: 'success' }],
  preview: { url: 'http://127.0.0.1:4173', status: 200, issues: [], consoleErrors: [], webVitals: { lcpMs: 3100, cls: 0.02, inpMs: 40 }, trace: { file: 'preview-trace.json', events: 1234 } },
  modelReview: '| Severity | File:Line |\n|---|---|\n| High | src/App.tsx:11 |',
  generatedAt: new Date('2026-12-21T00:00:00.000Z'),
};

describe('review report', () => {
  it('starts with the sticky-comment marker and renders the deterministic tables', () => {
    const md = renderReviewMarkdown(base);
    expect(md.startsWith(REVIEW_MARKER)).toBe(true);
    expect(md).toContain('| 🟠 High | `src/App.tsx:11` | UNSAFE_HTML_SINK |');
    expect(md).toContain('Not fully audited');
    expect(md).toContain('| Bonus 3 PR Checks | completed | success |');
  });

  it('marks Web Vitals against the "good" thresholds (LCP 2.5 s, INP 200 ms, CLS 0.1)', () => {
    const md = renderReviewMarkdown(base);
    expect(md).toContain('| LCP | 3100 ms ⚠️ regression |');
    expect(md).toContain('| INP | 40 ms ✅ |');
    expect(md).toContain('| CLS | 0.020 ✅ |');
    expect(md).toContain('`preview-trace.json` (1234 events)');
  });

  it('always demands human sign-off and states the bot cannot approve or merge', () => {
    const md = renderReviewMarkdown(base);
    expect(md).toContain('Human maintainer sign-off required');
    expect(md).toContain('cannot approve, push, update branches or merge');
  });

  it('still produces a complete report without the model (no API key)', () => {
    const md = renderReviewMarkdown({ ...base, modelReview: null, modelNote: 'GEMINI_API_KEY is not configured.' });
    expect(md).toContain('GEMINI_API_KEY is not configured.');
    expect(md).toContain('UNSAFE_HTML_SINK');
  });

  it('escapes table-breaking and HTML characters from untrusted repository data', () => {
    expect(cell('a|b\n<script>')).toBe('a\\|b &lt;script&gt;');
    const md = renderReviewMarkdown({ ...base, findings: [{ ...base.findings[0]!, file: 'x|y<img onerror=1>.ts' }] });
    expect(md).not.toContain('<img onerror');
  });

  it('strips NUL bytes and a forged marker from model output, and bounds its size', () => {
    const md = renderReviewMarkdown({ ...base, modelReview: `${REVIEW_MARKER}x\u0000${'y'.repeat(40_000)}` });
    expect(md).not.toContain('\u0000');
    expect(md.split(REVIEW_MARKER)).toHaveLength(2);
    expect(md.length).toBeLessThan(40_000);
  });
});
