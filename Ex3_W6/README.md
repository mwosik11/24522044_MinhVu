# Ex3_W6 — Man Dan FC Streak Tracker · AGENTS.md & CI Gates

[![Ex3 CI](https://github.com/mwosik11/24522044_MinhVu/actions/workflows/ex3-ci.yml/badge.svg)](https://github.com/mwosik11/24522044_MinhVu/actions/workflows/ex3-ci.yml)

Lab 6 · Exercise 3 (UIT · S3T). A small React 19 + TypeScript app used as the
target of a full verification pipeline:

- **Exercise 3.1** — `AGENTS.md` governance (root + nested scopes) and GitHub
  Actions quality gates: type check, ESLint, Vitest with bug-reproduction
  tests, Playwright E2E and an axe WCAG 2.2 scan.
- **Exercise 3.2** — the 2026 job-winning skills mapped to evidence in this
  repository: [`docs/SKILLS_2026.md`](docs/SKILLS_2026.md) and
  [`docs/INTERVIEW_DEFENSE.md`](docs/INTERVIEW_DEFENSE.md).

## Quick start

```bash
npm ci
npx playwright install chromium   # once per machine
npm run dev                       # http://localhost:5173
npm run ci                        # every gate, in CI order
```

Requires Node `>=22.12` (CI uses Node 24).

## Quality gates

| # | Gate | Command | What it stops |
| --- | --- | --- | --- |
| 1 | Static types | `npm run typecheck` | Type errors under `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` |
| 2 | Lint | `npm run lint` | `any`, floating promises, index keys, a11y mistakes, forbidden imports (GridFS, `ReactDOM.render`, Firebase v8), Heroku URLs |
| 3 | Unit and component | `npm test` | Domain, schema, `fetchJson` and form regressions (32 tests) |
| 4 | Dependency audit | `npm audit --omit=dev` (CI only) | Known high/critical vulnerabilities in runtime packages |
| 5 | End to end | `npm run e2e` | Broken user flows on the production build (6 specs) |
| 6 | Accessibility | `npm run e2e` (`a11y.spec.ts`) | Any axe violation tagged WCAG 2.0/2.1/2.2 A or AA |

Measured locally with Lighthouse on the production build:
**Accessibility 100 · Best Practices 100 · Performance 99.**
To reproduce: `npm run build && npm run preview`, open
`http://localhost:4173` in Chrome, DevTools → Lighthouse → Analyze.

## CI layout

GitHub reads workflows only from the repository root, so the workflow is
`Practical_Web/.github/workflows/ex3-ci.yml`. It is scoped to this folder:

- triggers only when `Ex3_W6/**` or the workflow file changes;
- every `run` step uses `working-directory: Ex3_W6`;
- the npm cache is keyed on `Ex3_W6/package-lock.json`;
- `quality` (gates 1–4) must pass before `e2e` (gates 5–6) starts;
- the Playwright HTML report is uploaded as an artifact on every run.

## Architecture

```
src/
├── domain/              pure, framework-free logic (own AGENTS.md)
│   ├── match.ts         Zod schemas → Match / MatchInput types, resultOf()
│   └── streak.ts        buildStreakReport(): streaks, record, form
├── lib/
│   ├── fetchJson.ts     fetch → check response.ok → Zod parse
│   └── formatDate.ts    time-zone-safe date formatting
├── features/matches/
│   ├── matchesReducer.ts  loading | ready | error state machine
│   └── useMatches.ts      AbortController-guarded loader
├── components/          StreakSummary, MatchTable, AddMatchForm, ResultBadge
└── App.tsx
tests/                   Vitest (jsdom + Testing Library)
e2e/                     Playwright specs + axe scan (own AGENTS.md)
public/matches.json      seeded season data
```

Data flow: `matches.json` → `fetchJson` (status check + Zod) → reducer →
`buildStreakReport` (sorts by kickoff, then counts) → UI. Results added through
the form are validated by the same Zod schema before they reach the reducer.

## Scope notes

- Sentry observability and the 2nd-from-bottom standings table belong to
  Homework 6 and are intentionally not part of this exercise.
- The app has no backend and no secrets, so CI needs no repository secrets.