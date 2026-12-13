# Exercise 3.2 — Job-Winning Web Developer Skills in 2026

The Lab 6 brief (slide 16, citing Stack Overflow 2026, GitHub Octoverse 2026,
State of JS/React and a Stanford hiring analysis) makes two claims:

1. **What AI has commoditised:** untyped CRUD endpoints, CSS clones and
   boilerplate `useEffect` code. Entry-level hiring in AI-exposed roles
   contracted by about 19%, and about 69% of developers regularly receive
   plausible-but-wrong AI code.
2. **What still wins jobs:** six *high-verification* skills, listed below.

This document maps each differentiator to **evidence I can show in this
repository**, how I demonstrate it in under a minute, and my honest gap.
Commit hashes refer to `github.com/mwosik11/24522044_MinhVu`.

---

## 1. Strict typing and runtime schemas

**Market signal:** TypeScript strict mode + Zod validation at every boundary.

| Evidence | Where |
| --- | --- |
| `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` | `Ex3_W6/tsconfig.app.json` |
| Types derived from schemas (`z.infer`), never duplicated | `Ex3_W6/src/domain/match.ts` |
| Network data parsed before use | `Ex3_W6/src/lib/fetchJson.ts` |
| Validated env config on client and server | Ex0 `f9422b3`, Ex1 `bd7e018` |
| Request bodies validated on the API | Ex1 `1fba9e4`, `5801ff4` |

**60-second demo:** change `"goalsFor": 0` to `"0"` in `public/matches.json`;
the app shows an alert instead of rendering wrong numbers.

**Gap:** no shared schema package between client and server yet.

## 2. Modern component architecture

**Market signal:** React 19, Vite, clear client/server boundaries.

| Evidence | Where |
| --- | --- |
| `createRoot` only; legacy mounting blocked by ESLint | `src/main.tsx`, `eslint.config.js` |
| State machine with a discriminated union | `src/features/matches/matchesReducer.ts` |
| Pure domain layer with its own AGENTS.md | `src/domain/` |
| Race-safe realtime feed with `_id` dedupe | Ex0 `f0d4119`, `4f52c0f` |

**Gap:** Next.js 16 server components and server actions are not covered in
Lab 6; next step is a small RSC version of this tracker.

## 3. Robust backend and security

**Market signal:** hardened auth, secure uploads, XSS/CSRF awareness.

| Evidence | Where |
| --- | --- |
| Firebase ID token guard with tests | Ex1 `d57e17e` |
| Presigned R2 upload bound to content type and length | Ex1 `79eba4d`, `588bcd1` |
| Multer 2.x with magic-byte check and size limit | Ex1 `6f20816` |
| Express 5 async errors with a JSON error handler | Ex1 `537a3c1` |
| `dangerouslySetInnerHTML` banned by lint | `react/no-danger` in every Lab 6 ESLint config |

**Gap:** the brief highlights PostgreSQL and OAuth 2.1; Lab 6 used MongoDB
and Firebase Auth. Next step: rebuild the posts API on PostgreSQL with
row-level security.

## 4. Automated CI/CD and observability

**Market signal:** Vitest, Playwright, GitHub Actions, Sentry/OpenTelemetry.

| Evidence | Where |
| --- | --- |
| Two-job pipeline: quality → e2e, least-privilege token | `.github/workflows/ex3-ci.yml` |
| Bug-reproduction tests named `regression:` | `tests/domain/streak.test.ts`, `e2e/streak.spec.ts` |
| Production-build E2E with Playwright report artifact | `playwright.config.ts` |
| Mutation checks: each key test was proven to fail on broken code | `AI_FAILURE_AUDIT.md`, `project-rules.md` §4 |

**Gap:** Sentry error and Core Web Vitals tracking is scheduled for
Homework 6.

## 5. AI verification discipline

**Market signal:** tech leads trust AI-authored PRs only when tests back them.

| Evidence | Where |
| --- | --- |
| Three audited failure logs with root cause and fix commit | Ex1, Ex2 and Ex3 `AI_FAILURE_AUDIT.md` |
| Example: tool output hid evidence, model invented `Modal.tsx:14` | Ex2 `cd2e826` |
| Example: retired model ID caught by a real API call | Ex2 `c6b5ac1` |
| Contract-first 4-stage loop written down | every `project-rules.md` |

**60-second demo:** the 90-second PR audit in
[`INTERVIEW_DEFENSE.md`](INTERVIEW_DEFENSE.md#challenge-d--90-second-ai-code-audit).

## 6. MCP tooling and accessibility

**Market signal:** custom MCP agents and WCAG 2.2 AA (European Accessibility Act).

| Evidence | Where |
| --- | --- |
| MCP server v2 with `outputSchema` + `structuredContent` | Ex2 `208ce48` |
| Bounded agent: `isStepCount(15)` + human approval for patches | Ex2 `906d352` |
| Axe scan gating CI with WCAG 2.2 tags | `e2e/a11y.spec.ts` |
| Lighthouse accessibility 100 on the production build | `README.md` |
| Focus management, linked errors, 44 px targets, no colour-only meaning | `src/components/AddMatchForm.tsx`, `src/index.css` |

**Gap:** no manual screen-reader pass recorded yet (VoiceOver on macOS is the
next step).

---

## What I stopped investing in

Hand-writing boilerplate CRUD, copying CSS layouts and memorising API
signatures. An assistant produces those in seconds; my time goes into the
contract, the tests and reading the diff.

## 90-day plan

| Weeks | Focus | Proof of work |
| --- | --- | --- |
| 1–4 | Sentry + OpenTelemetry, Web Vitals budgets in CI | Homework 6 dashboard |
| 5–8 | PostgreSQL + OAuth 2.1 (PKCE) API | new repo with CI and threat model |
| 9–12 | Next.js 16 RSC port of the tracker, screen-reader audit | deployed app + audit notes |