# TASK_DECOMPOSITION.md — Exercise 3

Each task is one prompt, one verification loop and one commit.

| ID | Task | Contract written first | Verified by | Commit |
| --- | --- | --- | --- | --- |
| T-01 | Scaffold Vite + React 19 + TS strict | `tsconfig.*.json` flags | `tsc -b`, `vite build` | `chore: scaffold …` |
| T-02 | ESLint 9 flat config, type-aware + a11y | rule list | `npm run lint` on a file with planted violations | `chore: configure ESLint …` |
| T-03 | Vitest + jsdom + Testing Library | `vitest.config.ts` | smoke test | `chore: configure Vitest …` |
| T-04 | AGENTS.md (root, `src/domain`, `e2e`) + project rules | AAIF sections | review | `docs: add AGENTS.md …` |
| T-05 | Match schema | `MatchInputSchema`, `MatchSchema` | 10 tests | `feat(domain): add Zod match schema …` |
| T-06 | Streak calculator | `StreakReport` interface | 6 tests | `feat(domain): compute losing streaks …` |
| T-07 | `fetchJson` with status check | `HttpError`, generic schema param | 4 tests + mutation check | `feat(lib): add fetchJson …` |
| T-08 | Load season, summary, table | `MatchesState` union | reducer + App tests | `feat(ui): load the season …` |
| T-09 | Accessible result form | field error map | 3 component tests | `feat(ui): add accessible form …` |
| T-10 | Late-entry streak bug | `regression:` tests (red first) | 3 tests | `fix(domain): sort matches …` |
| T-11 | Playwright flows + axe | user stories | 8 specs + mutation checks | `test(e2e): …` |
| T-12 | GitHub Actions gates | job graph | `actionlint`, clean `npm ci` run | `ci: …` |
| T-13 | README, architecture, decomposition | — | review | `docs: add README …` |
| T-14 | 2026 skills portfolio (Ex 3.2) | 6 differentiators | links resolve | `docs: map 2026 …` |
| T-15 | Live defense answers A–D | slide 28 bank | code excerpts match repo | `docs: add live-defense …` |
| T-16 | AI failure audit | entry template | hashes match `git log` | `docs: log Exercise 3 AI failures …` |