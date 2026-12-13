# AI_FAILURE_AUDIT.md — Exercise 3

Real failures encountered while building Exercise 3 (AGENTS.md governance +
CI verification gates) with an AI assistant (Claude). Prompts were written in
Vietnamese; they are quoted here in English translation. Each entry follows
the mandatory post-mortem format.

| # | Area | Detected by | Fixed in |
|---|---|---|---|
| 01 | CI template pinned an unsupported Node version | `npm view vitest engines` before the first push | `9d4937c` |
| 02 | Streak counted in entry order, not match order | `regression:` unit tests (red first) | `f1c9ef1` |
| 03 | Form guide had no stable ids → index keys | `react/no-array-index-key` while building the UI | `5e1e5ab` |
| 04 | Keyboard E2E assumed Tab leaves a date input | Playwright run (`status` stayed empty) | `7f729e9` |

---

## #01 — Copied CI template would have failed on Node 20
- **Date:** 2026-12-13
- **(1) Prompt issued:** "Continue with Exercise 3" (3.1: GitHub Actions gates for
  typecheck, lint, Vitest and Playwright, following the ci.yml on slide 32)
- **(2) Faulty AI output (first draft, copied from the slide):**
  ```yaml
  - uses: actions/checkout@v4
  - uses: actions/setup-node@v4
    with: { node-version: 20, cache: 'npm' }
  - run: npm ci
  ```
- **(3) Architectural root cause:** the template predates the toolchain this
  project pins. Vitest 5 declares `engines.node: ^22.12.0 || ^24.0.0 || >=26.0.0`
  and Vite 8 needs `^20.19 || >=22.12`, so the test step cannot run on Node 20.
  The v4 actions also run on the deprecated Node 20 Actions runtime. In a
  monorepo the template is wrong twice more: `npm ci` runs at the repo root
  (no `package.json` there) and the npm cache key points at a lockfile that
  does not exist.
- **(4) Verified manual fix:** Node 24, `actions/checkout@v6`,
  `actions/setup-node@v6`, `actions/upload-artifact@v6`;
  `defaults.run.working-directory: Ex3_W6`;
  `cache-dependency-path: Ex3_W6/package-lock.json`; `paths:` filters so the
  workflow only runs for this folder; `permissions: contents: read`.
  Commit `9d4937c` · evidence: `actionlint` clean; a clean checkout with
  `CI=true` ran `npm ci` → typecheck → lint → 32 Vitest → 8 Playwright green.

## #02 — Streak calculator assumed chronological input
- **Date:** 2026-12-13
- **(1) Prompt issued:** Task T-06 — "compute the current and longest losing
  streak from the season's matches"
- **(2) Faulty AI output:**
  ```ts
  export function buildStreakReport(matches: readonly Match[]): StreakReport {
    const results = matches.map(resultOf) // entry order, not kickoff order
  ```
- **(3) Architectural root cause:** the AI treated array order as match order.
  The form appends results in the order they are typed, so a fixture recorded
  late for an earlier date became "the most recent match". Entering an August
  win after four September losses reset the current losing streak from 4 to 0.
  This defect was kept in the history on purpose so the bug-first workflow
  required by Exercise 3.1 is visible in the commits.
- **(4) Verified manual fix:** three `regression:` tests were written first and
  failed (3 failed | 6 passed); the fix sorts with `toSorted(byKickoff)` (date,
  then id for determinism) inside the domain function, and `src/domain/AGENTS.md`
  now forbids assuming input order. Commit `f1c9ef1` · evidence: 32/32 Vitest;
  E2E spec `regression: a late entry for an earlier date keeps the current
  streak` fails when the sort is removed (`Expected "4", Received "0"`).

## #03 — Form guide returned bare results with nothing to key on
- **Date:** 2026-12-13
- **(1) Prompt issued:** Task T-06 — "include the last-five form in the report"
- **(2) Faulty AI output:**
  ```ts
  form: Result[]                      // ['D', 'L', 'W', 'L', 'L']
  form: results.slice(-FORM_LENGTH),
  ```
- **(3) Architectural root cause:** a list of plain letters has no identity.
  Rendering it forces `key={index}` (or a key built from the letter, which
  repeats), which the project bans because React then reuses the wrong DOM
  node when the list shifts.
- **(4) Verified manual fix:** the report returns
  `FormEntry { id: string; result: Result }` built from the matches, and the
  UI uses `key={entry.id}`. Caught before the domain commit was finalised.
  Commit `5e1e5ab` · evidence: `react/no-array-index-key` passes;
  test asserts every form entry has a non-empty id.

## #04 — Keyboard-only E2E test depended on browser-specific date input behaviour
- **Date:** 2026-12-13
- **(1) Prompt issued:** Task T-11 — "add an E2E test proving the form works
  with the keyboard alone"
- **(2) Faulty AI output:**
  ```ts
  await page.getByLabel('Kickoff date').focus()
  await page.keyboard.type('10032026')
  await page.keyboard.press('Tab')   // assumed: focus moves to Opponent
  await page.keyboard.type('Kingsway Town')
  ```
  → `getByRole('status')` stayed empty; the ARIA snapshot showed
  `textbox "Opponent" [required]` with no value.
- **(3) Architectural root cause:** a native `<input type="date">` has internal
  month/day/year segments. In Chrome the first Tab after typing stayed inside
  the date control, so the opponent name went nowhere. Segment order and Tab
  behaviour also depend on the browser and locale, so the test was flaky by
  design, not by timing.
- **(4) Verified manual fix:** the date is set with `fill('2026-10-03')`; the
  rest of the form is driven by the keyboard, and the spec asserts
  `toBeFocused()` after every Tab, so a broken tab order fails with a precise
  message. `playwright.config.ts` pins `locale: 'en-US'` and `timezoneId: 'UTC'`.
  Commit `7f729e9` · evidence: 8/8 Playwright specs pass; axe reports zero
  violations; removing the Opponent label makes the axe spec fail (`label` rule).