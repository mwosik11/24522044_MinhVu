# project-rules.md — HW3_W6

## Stack (pinned majors)
| Concern | Choice |
| --- | --- |
| UI | React 19.3 (`createRoot`, `useSyncExternalStore`, native `<dialog>`), Vite 8 |
| Language | TypeScript ~6.0 strict + `noUncheckedIndexedAccess` + `exactOptionalPropertyTypes`, project references (app / test / node) |
| Validation | Zod 4 (`parseSeason`) |
| Observability | `@sentry/react` 11 (`browserTracingIntegration`, metrics), `web-vitals` 6 |
| Unit tests | Vitest 5 + jsdom 31 + Testing Library 16 + jest-dom 8 |
| E2E | Playwright 1.66 (Chromium desktop + Pixel 7) + `@axe-core/playwright` |
| Lint | ESLint 10 flat config, typescript-eslint strict, react-hooks 7, `eslint-plugin-jsx-a11y-x` strict |
| CI | GitHub Actions on Node 24, actions v6, Lighthouse CI 0.17 |
| Hosting | Any static host (Vercel / Cloudflare Pages / Netlify / GitHub Pages via `VITE_BASE_PATH`) |

## Domain rules (the "streak-edge" contract)
- A result counts only when `status` is `finished` or `awarded`.
- `postponed`, `abandoned`, `scheduled` never extend or break a streak; `live` only produces a *provisional* value.
- A draw breaks a losing streak.
- Chronology: kick-off time, then match id (deterministic for equal kick-offs, independent of input order).
- Table: points → goal difference → goals scored → head-to-head points → name. Deductions after totals.
- "2nd from bottom" = position N−1; delta = focus points − that team's points.

## Forbidden
- Casting fetched JSON to a type; `any`; non-null `!` on data.
- Global mutable state outside feed stores; `setState` in effects to mirror props.
- Auto-playing / auto-advancing content without user control.
- Hard-coded `tracesSampleRate: 1`, `sendDefaultPii` (removed in SDK v11), eager Sentry import.
- Committing `.env*` (except `.env.example`), build output, reports.

## Required
- Every bug fix lands with a regression test (unit or E2E) and an `AI_FAILURE_AUDIT.md` entry if AI-made.
- Every interactive element: visible focus, ≥ 44 px target, accessible name.
- Live regions for changes that happen without user action (streak updates).