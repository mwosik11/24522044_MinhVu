export type Impact = 'critical' | 'serious' | 'moderate' | 'minor';

export interface A11yViolation {
  rule: string;
  /** WCAG 2.2 success criterion, or "best-practice" */
  wcag: string;
  impact: Impact;
  message: string;
  /** Role/name path (route audits) or tag + line (source audits) */
  target: string;
}

export const IMPACT_ORDER: Record<Impact, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 };