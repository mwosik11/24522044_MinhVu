import type * as SentryApi from '@sentry/react';
import { onCLS, onINP, onLCP, type Metric } from 'web-vitals';
import { z } from 'zod';

/**
 * Sentry RUM for the tracker.
 *
 * - browserTracingIntegration() records page-load traces and, through its built-in web-vitals
 *   integration, attaches LCP, CLS and INP to them.
 * - recordVital() also emits each vital as a metric with its rating, so alerts can use the p75
 *   (Google's thresholds) independent of trace sampling.
 * - The SDK is loaded with a dynamic import and only when a DSN is configured: without a DSN
 *   (local dev, CI, tests) not a single byte of Sentry is downloaded, which keeps LCP low.
 *   Trade-off: errors thrown before the SDK finishes loading are not reported.
 */
type Sentry = typeof SentryApi;
let sentry: Sentry | null = null;

const EnvSchema = z.object({
  VITE_SENTRY_DSN: z.string().trim().optional(),
  VITE_SENTRY_ENVIRONMENT: z.string().trim().min(1).optional(),
  VITE_SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).optional().catch(undefined),
  VITE_APP_RELEASE: z.string().trim().optional(),
  MODE: z.string().optional(),
  PROD: z.boolean().optional(),
});

export interface ObservabilityConfig {
  dsn: string;
  environment: string;
  tracesSampleRate: number;
  release?: string;
}

/** Defaults: 20% of page loads traced in production (quota), everything elsewhere. */
export function readObservabilityConfig(env: Record<string, unknown>): ObservabilityConfig | null {
  const parsed = EnvSchema.parse(env);
  const dsn = parsed.VITE_SENTRY_DSN;
  if (!dsn) return null;
  const prod = parsed.PROD ?? parsed.MODE === 'production';
  return {
    dsn,
    environment: parsed.VITE_SENTRY_ENVIRONMENT ?? (prod ? 'production' : 'development'),
    tracesSampleRate: parsed.VITE_SENTRY_TRACES_SAMPLE_RATE ?? (prod ? 0.2 : 1),
    ...(parsed.VITE_APP_RELEASE ? { release: parsed.VITE_APP_RELEASE } : {}),
  };
}

export async function initObservability(env: Record<string, unknown>): Promise<boolean> {
  const config = readObservabilityConfig(env);
  if (!config) return false;
  const loaded = await import('@sentry/react');
  loaded.init({
    ...config,
    integrations: [loaded.browserTracingIntegration()],
    // Same-origin requests only: never leak trace headers to third-party hosts
    tracePropagationTargets: ['localhost', /^\/(?!\/)/],
    // SDK v11 replaced sendDefaultPii with per-category switches
    dataCollection: { userInfo: false, cookies: false, httpBodies: [] },
  });
  loaded.setTag('app', 'man-dan-fc-tracker');
  sentry = loaded;
  reportWebVitals();
  return true;
}

/** For tests: forget the loaded SDK. */
export function resetObservability(): void {
  sentry = null;
}

/** Google's "good" thresholds (p75): LCP < 2.5 s, INP < 200 ms, CLS < 0.1. */
export const VITAL_BUDGETS = { LCP: 2500, INP: 200, CLS: 0.1 } as const;
type VitalName = keyof typeof VITAL_BUDGETS;

export function recordVital(metric: Pick<Metric, 'name' | 'value' | 'rating' | 'navigationType'>): void {
  if (!sentry || !(metric.name in VITAL_BUDGETS)) return;
  const name = metric.name as VitalName;
  sentry.metrics.distribution(`web_vital.${name.toLowerCase()}`, metric.value, {
    unit: name === 'CLS' ? '' : 'millisecond',
    attributes: { rating: metric.rating, navigation_type: metric.navigationType },
  });
  if (metric.rating === 'poor') {
    sentry.addBreadcrumb({
      category: 'web-vital',
      level: 'warning',
      message: `${name} ${metric.value.toFixed(name === 'CLS' ? 3 : 0)} exceeds budget ${VITAL_BUDGETS[name]}`,
    });
  }
}

export function reportWebVitals(): void {
  onLCP(recordVital);
  onINP(recordVital);
  onCLS(recordVital);
}

/** Render errors (error boundary, React root hooks). */
export function reportError(error: unknown, componentStack?: string | null): void {
  if (!sentry) {
    console.error(error);
    return;
  }
  sentry.captureReactException(error, { componentStack: componentStack ?? null });
}

/** A broken data contract is a bug worth an alert; plain network failures are not. */
export function reportDataError(error: Error): void {
  sentry?.captureException(error, { tags: { area: 'season-feed' } });
}

/** Breadcrumb + gauge whenever the official streak changes while the page is open. */
export function trackStreakChange(previous: number, next: number): void {
  sentry?.addBreadcrumb({ category: 'streak', message: `losing streak ${previous} → ${next}`, level: 'info' });
  sentry?.metrics.gauge('man_dan.losing_streak', next);
}