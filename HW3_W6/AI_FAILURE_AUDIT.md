# AI_FAILURE_AUDIT.md — HW3_W6

Real defects that AI-generated code — or the AI-written lab contract (Lab 6, slide 32, "HW6 code
contract") — introduced while building this homework. Each was caught by a gate (tsc, ESLint, Vitest,
Playwright, axe, Lighthouse) before it was committed.
Format: **(1) prompt / source → (2) faulty output → (3) root cause → (4) verified fix**.

> Date of all entries: 2026-12-15. Fill in the commit hashes (`git log --oneline`) after committing.

---

## F-01 · Workflow placed in `HW3_W6/.github/workflows/ci.yml` never runs
1. **Source:** contract slide 32 shows `.github/workflows/ci.yml` next to the app code.
2. **Faulty output:** the workflow file inside the homework folder.
3. **Root cause:** GitHub only reads workflows from the repository root. In this mono-repo (one folder per
   exercise) the file would be silently ignored — CI "configured" but never executed.
4. **Fix:** `Practical_Web/.github/workflows/hw3-w6-ci.yml`, triggered by `paths: HW3_W6/**` and running every
   step with `working-directory: HW3_W6`, so other homework folders are unaffected.
   Fix commit: `________` (commit 11)

## F-02 · Contract pins an end-of-life runtime and slow browser install
1. **Source:** contract: `actions/checkout@v4`, `setup-node@v4` with `node-version: 20`, `npx playwright install --with-deps`.
2. **Faulty output:** the same YAML copied verbatim.
3. **Root cause:** stale training data. Node 20 reached end-of-life on 2026-04-30; `--with-deps` without a browser
   name downloads Chromium, Firefox and WebKit although only Chromium is tested (minutes per run).
4. **Fix:** Node 24, actions v6 (as the repo's existing Ex3 workflow), `npx playwright install --with-deps chromium`,
   npm cache keyed on `HW3_W6/package-lock.json`.
   Fix commit: `________` (commit 11)

## F-03 · `tracesSampleRate: 1.0` hard-coded for production
1. **Source:** contract `src/lib/observability.ts`.
2. **Faulty output:** `Sentry.init({ ..., tracesSampleRate: 1.0 })` shipped to every visitor.
3. **Root cause:** a debugging value presented as production config; with matchday traffic spikes every page
   load becomes a trace and the quota is gone within hours.
4. **Fix:** `VITE_SENTRY_TRACES_SAMPLE_RATE` validated by Zod (0..1), default 0.2 in production / 1 in dev, plus an
   ESLint `no-restricted-syntax` rule rejecting a literal `tracesSampleRate: 1`.
   Tests: `tests/lib/observability.test.ts › samples 20% in production…`.
   Fix commit: `________` (commit 7, lint rule commit 2)

## F-04 · `trackCoreWebVitals()` with `Sentry.setMeasurement` reports nothing reliable
1. **Source:** contract `trackCoreWebVitals(metric) { Sentry.setMeasurement(metric.name, metric.value, 'millisecond') }`.
2. **Faulty output:** a helper that sets a measurement for every vital, all in milliseconds.
3. **Root cause:** `setMeasurement` attaches to the *active span*; INP and CLS are reported late (on interaction /
   page hide), after the page-load span has ended, so they are silently dropped. CLS is unitless, not ms.
   And `browserTracingIntegration()` already records LCP/INP/CLS on the page-load trace — the helper duplicated it.
4. **Fix:** rely on `browserTracingIntegration()` for trace-level vitals and send each vital additionally as a
   `Sentry.metrics.distribution('web_vital.<name>')` with its rating (CLS unit `''`), independent of sampling.
   Tests: `recordVital` cases in `tests/lib/observability.test.ts`.
   Fix commit: `________` (commit 7)

## F-05 · `sendDefaultPii: false` does not exist in Sentry SDK v11
1. **Prompt:** "Initialise Sentry without collecting personal data."
2. **Faulty output:** `Sentry.init({ ..., sendDefaultPii: false })`.
3. **Root cause:** option from SDK ≤ 10; v11 replaced it with granular `dataCollection`.
   `tsc`: *Object literal may only specify known properties, and 'sendDefaultPii' does not exist in type 'BrowserOptions'*.
4. **Fix:** `dataCollection: { userInfo: false, cookies: false, httpBodies: [] }`.
   Fix commit: `________` (commit 7)

## F-06 · Every caught render error would be reported twice
1. **Prompt:** "Wire React 19 root error hooks to Sentry and wrap the app in Sentry.ErrorBoundary."
2. **Faulty output:** `createRoot(el, { onUncaughtError, onCaughtError, onRecoverableError: Sentry.reactErrorHandler() })`
   plus `<Sentry.ErrorBoundary>`.
3. **Root cause:** `onCaughtError` fires for errors an error boundary caught — which the boundary also reports.
   It also failed `tsc` under `exactOptionalPropertyTypes` (React's `componentStack?: string` vs Sentry's `string | null`).
4. **Fix:** `AppErrorBoundary` reports caught errors once; the root only registers `onUncaughtError` and
   `onRecoverableError` through `reportError()`. Test: `tests/components/AppErrorBoundary.test.tsx` (called once).
   Fix commit: `________` (commit 9)

## F-07 · Sentry bundled eagerly: 502 kB main chunk even with no DSN
1. **Prompt:** "Add Sentry RUM to main.tsx."
2. **Faulty output:** `import * as Sentry from '@sentry/react'` at the top of `main.tsx`.
3. **Root cause:** the SDK (~450 kB) was parsed on every visit, including local dev, CI and Lighthouse runs where
   no DSN exists — the opposite of a performance-monitoring tool's goal.
4. **Fix:** `observability.ts` loads the SDK with `import('@sentry/react')` only when a DSN is configured
   (main chunk 341 kB, Sentry in a separate chunk). E2E: `dashboard.spec.ts › does not download the Sentry SDK…`.
   Trade-off documented: errors before the SDK loads are not reported.
   Fix commit: `________` (commit 7, test commit 10)

## F-08 · Loading placeholder caused CLS 0.798 (Lighthouse performance 76)
1. **Prompt:** "Show a loading message until the season JSON arrives."
2. **Faulty output:** a one-line placeholder; when the dashboard replaced it, the footer jumped by a full screen.
3. **Root cause:** no space reserved for async content. Caught by Lighthouse CI (CLS 0.798, score 76).
4. **Fix:** `main { min-height: 100vh }` reserves the viewport. Re-measured: CLS 0.003, all four Lighthouse
   categories 100. The performance budget is now an `error` assertion in `lighthouserc.cjs`.
   Fix commit: `________` (commit 9, budget commit 11)

## F-09 · Focus returned to the wrong story after browsing
1. **Prompt:** "When the story dialog closes, return focus to the story button."
2. **Faulty output:** `openerRefs.current[index]` with `index` = the story currently shown.
3. **Root cause:** after pressing → the index changed, so focus landed on a different button than the one the user
   activated (WCAG 2.4.3 focus order). Caught by Playwright `fan stories: … focus returns`.
4. **Fix:** remember the opener in `openedFrom` ref at open time. Unit + E2E tests browse before closing.
   Fix commit: `________` (commit 9)

## F-10 · Demo replay skipped its first steps on slow loads
1. **Prompt:** "`?feed=demo`: advance a scripted live match every 8 seconds."
2. **Faulty output:** `setInterval` started in `subscribe()`, before the base season had loaded.
3. **Root cause:** ticks that fired while `base === null` were discarded, so on a slow network the live part of the
   demo never appeared. Caught by the mobile axe test that waited for the provisional badge.
4. **Fix:** the match clock starts in `onSource` when the base season first arrives.
   Fix commit: `________` (commit 6)

## F-11 · Timeout message never shown in some runtimes
1. **Prompt:** "Abort after 10 s and show 'server too slow'."
2. **Faulty output:** `err instanceof Error && err.name === 'TimeoutError'`.
3. **Root cause:** `DOMException` is not an `Error` subclass in jsdom (and older engines), so the check failed and the
   raw "TimeoutError: …" text leaked to users. Caught by `httpSeasonFeed.test.ts › times out…`.
4. **Fix:** read `name` structurally before normalising the error.
   Fix commit: `________` (commit 6)

## F-12 · Accessibility lint plugin blocked by ESLint peer range
1. **Prompt:** "Add eslint-plugin-jsx-a11y to the ESLint 10 config."
2. **Faulty output:** `npm i eslint-plugin-jsx-a11y` → peer dependency conflict (`eslint ^3 … ^9`); the suggested
   workaround was downgrading to ESLint 9, which npm now flags as *no longer supported*.
3. **Root cause:** the original plugin has not released ESLint 10 support.
4. **Fix:** maintained fork `eslint-plugin-jsx-a11y-x` (peer `^9 || ^10`) with its `strict` preset on `src/**/*.tsx`.
   Fix commit: `________` (commit 2)