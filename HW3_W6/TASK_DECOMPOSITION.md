# TASK_DECOMPOSITION.md — HW3_W6

Goal (Lab 6 HW3 + HW6 contract): live losing-streak & 2nd-from-bottom dashboard for Man Dan FC,
with GitHub Actions CI (tsc, ESLint, Vitest streak-edge tests, headless Playwright), Sentry RUM with
Core Web Vitals, WCAG 2.2 AA / Lighthouse ≥ 95, live URL, README, `.env.example`, AI failure audit.

| # | Task | Output | Verified by | Commit |
| --- | --- | --- | --- | --- |
| T1 | Governance | `AGENTS.md`, `project-rules.md`, this file, `.gitignore` | review | 1 |
| T2 | Scaffold | Vite + React 19 + TS project refs, ESLint (jsx-a11y), Vitest, `.env.example` | `npm run typecheck` | 2 |
| T3 | Streak domain | Zod schema, results ordering, losing streak + provisional | `tests/domain/streak.test.ts` | 3 |
| T4 | Table domain | standings (tiebreakers, deductions), relegation watch (N−1 delta, movement) | `standings/relegation.test.ts` | 4 |
| T5 | Data | deterministic season generator + published JSON + contract tests | `tests/domain/schema.test.ts` | 5 |
| T6 | Real-time feed | polling store (backoff, visibility, teardown), demo replay | `tests/feed/*` | 6 |
| T7 | Observability | lazy Sentry, browser tracing, web-vitals metrics, error reporting | `tests/lib/observability.test.ts` | 7 |
| T8 | UI building blocks | dashboard selector, cards, accessible table, results | typecheck + lint | 8 |
| T9 | App shell | stories dialog, live status, announcer, error boundary, styles | `tests/components/*` | 9 |
| T10 | E2E | Playwright flows, live polling with fake clock, axe WCAG 2.2 AA (desktop + mobile) | `npm run e2e` | 10 |
| T11 | CI/CD | root workflow scoped to HW3_W6, Lighthouse CI budgets | GitHub Actions run | 11 |
| T12 | Docs | README (architecture, deploy, Sentry), AI failure audit | review | 12 |