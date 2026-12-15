import { afterEach, describe, expect, it, vi } from 'vitest';

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  browserTracingIntegration: vi.fn(() => ({ name: 'BrowserTracing' })),
  setTag: vi.fn(),
  captureException: vi.fn(),
  captureReactException: vi.fn(),
  addBreadcrumb: vi.fn(),
  metrics: { distribution: vi.fn(), gauge: vi.fn() },
}));
vi.mock('@sentry/react', () => sentry);
vi.mock('web-vitals', () => ({ onLCP: vi.fn(), onINP: vi.fn(), onCLS: vi.fn() }));

import * as webVitals from 'web-vitals';
import {
  initObservability,
  readObservabilityConfig,
  recordVital,
  reportDataError,
  reportError,
  resetObservability,
  trackStreakChange,
} from '../../src/lib/observability';

afterEach(() => resetObservability());

describe('readObservabilityConfig', () => {
  it('is disabled without a DSN', () => {
    expect(readObservabilityConfig({ VITE_SENTRY_DSN: '' })).toBeNull();
    expect(readObservabilityConfig({})).toBeNull();
  });

  it('samples 20% in production and 100% elsewhere by default', () => {
    expect(readObservabilityConfig({ VITE_SENTRY_DSN: 'https://k@o.ingest.sentry.io/1', PROD: true })).toMatchObject({
      environment: 'production',
      tracesSampleRate: 0.2,
    });
    const dev = readObservabilityConfig({ VITE_SENTRY_DSN: 'https://k@o.ingest.sentry.io/1', PROD: false });
    expect(dev?.environment).toBe('development');
    expect(dev?.tracesSampleRate).toBe(1);
  });

  it('accepts an explicit rate and ignores invalid ones', () => {
    const dsn = 'https://k@o.ingest.sentry.io/1';
    expect(readObservabilityConfig({ VITE_SENTRY_DSN: dsn, VITE_SENTRY_TRACES_SAMPLE_RATE: '0.05', PROD: true })?.tracesSampleRate).toBe(0.05);
    expect(readObservabilityConfig({ VITE_SENTRY_DSN: dsn, VITE_SENTRY_TRACES_SAMPLE_RATE: '7', PROD: true })?.tracesSampleRate).toBe(0.2);
    expect(readObservabilityConfig({ VITE_SENTRY_DSN: dsn, VITE_APP_RELEASE: 'abc123' })?.release).toBe('abc123');
  });
});

describe('initObservability', () => {
  it('does not load or init Sentry without a DSN', async () => {
    expect(await initObservability({})).toBe(false);
    expect(sentry.init).not.toHaveBeenCalled();
    trackStreakChange(5, 6); // safe no-op
    expect(sentry.addBreadcrumb).not.toHaveBeenCalled();
  });

  it('initialises browser tracing, same-origin propagation and Core Web Vitals', async () => {
    expect(await initObservability({ VITE_SENTRY_DSN: 'https://k@o.ingest.sentry.io/1', PROD: true })).toBe(true);
    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: 'https://k@o.ingest.sentry.io/1',
        tracesSampleRate: 0.2,
        integrations: [{ name: 'BrowserTracing' }],
        dataCollection: expect.objectContaining({ userInfo: false }),
      }),
    );
    const targets = (sentry.init.mock.calls[0]?.[0] as { tracePropagationTargets: Array<string | RegExp> }).tracePropagationTargets;
    const regex = targets.find((t): t is RegExp => t instanceof RegExp);
    expect(regex?.test('/data/season.json')).toBe(true);
    expect(regex?.test('//evil.example/x')).toBe(false);
    expect(webVitals.onLCP).toHaveBeenCalledWith(recordVital);
    expect(webVitals.onINP).toHaveBeenCalledWith(recordVital);
    expect(webVitals.onCLS).toHaveBeenCalledWith(recordVital);
  });
});

describe('reporting helpers (after init)', () => {
  it('records vitals as metrics and flags poor ones', async () => {
    await initObservability({ VITE_SENTRY_DSN: 'https://k@o.ingest.sentry.io/1' });
    recordVital({ name: 'LCP', value: 4100, rating: 'poor', navigationType: 'navigate' });
    recordVital({ name: 'CLS', value: 0.02, rating: 'good', navigationType: 'navigate' });
    recordVital({ name: 'TTFB', value: 50, rating: 'good', navigationType: 'navigate' });
    expect(sentry.metrics.distribution).toHaveBeenCalledWith('web_vital.lcp', 4100, expect.objectContaining({ unit: 'millisecond' }));
    expect(sentry.metrics.distribution).toHaveBeenCalledWith('web_vital.cls', 0.02, expect.objectContaining({ unit: '' }));
    expect(sentry.metrics.distribution).toHaveBeenCalledTimes(2);
    expect(sentry.addBreadcrumb).toHaveBeenCalledWith(expect.objectContaining({ message: 'LCP 4100 exceeds budget 2500' }));
  });

  it('forwards render errors, data errors and streak changes', async () => {
    await initObservability({ VITE_SENTRY_DSN: 'https://k@o.ingest.sentry.io/1' });
    const boom = new Error('boom');
    reportError(boom, 'in App');
    reportDataError(boom);
    trackStreakChange(5, 6);
    expect(sentry.captureReactException).toHaveBeenCalledWith(boom, { componentStack: 'in App' });
    expect(sentry.captureException).toHaveBeenCalledWith(boom, { tags: { area: 'season-feed' } });
    expect(sentry.metrics.gauge).toHaveBeenCalledWith('man_dan.losing_streak', 6);
  });
});