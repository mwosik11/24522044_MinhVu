# AGENTS.md — Ex3_W6 · Man Dan FC Streak Tracker

Instructions for AI coding agents (and humans) working in this folder.
This file follows the AAIF `AGENTS.md` convention: the **nearest** `AGENTS.md`
to the file being edited wins. Nested rules live in:

- `src/domain/AGENTS.md` — pure domain logic
- `e2e/AGENTS.md` — Playwright end-to-end specs

Human workflow rules (how AI output is verified) live in `project-rules.md`.

This folder is self-contained: it has its own `package.json`, lockfile and
configs. Never read from or write to sibling `Ex*_W*` / `HW*_W*` folders.

## Project

A React 19 + TypeScript app that tracks Man Dan FC results and reports the
current losing streak, the longest losing streak, the current winless run and
the last-five form. Match data is validated with Zod at every boundary.

## Commands

Run every command from this folder (`Ex3_W6/`).

| Purpose | Command |
| --- | --- |
| Install (exact lockfile) | `npm ci` |
| Dev server | `npm run dev` |
| Type check (`tsc -b`, every config has `noEmit`) | `npm run typecheck` |
| Lint (zero warnings) | `npm run lint` |
| Unit and component tests | `npm test` |
| End-to-end + axe tests | `npm run e2e` |
| Every gate, in CI order | `npm run ci` |

## Pinned toolchain — do not upgrade without asking

- Node `>=22.12` (Vitest 5 and Vite 8 requirement). CI uses Node 24.
- TypeScript `~6.0.3`: `typescript-eslint` 8.x supports `<6.1` only.
- ESLint `9.x`: `eslint-plugin-jsx-a11y` does not support ESLint 10 yet.
- Zod `4.x`: use the v4 API (`z.iso.date()`, `z.int()`, `{ error: '…' }`).

## Code rules

1. TypeScript strict mode. No `any`, no `as` casts on external data, no
   non-null assertions on values that can really be missing.
2. Validate every external input with Zod: `fetch` responses, form data,
   anything from `localStorage`. Derive types with `z.infer`, never duplicate them.
3. `fetch` calls go through `src/lib/fetchJson.ts`, which checks `response.ok`
   before parsing. Never call `response.json()` on an unchecked response.
4. Effects that start async work must clean up (`AbortController`). State that
   depends on previous state uses a reducer or a functional update — never a
   value captured in a stale closure.
5. Lists use `key={item.id}`. Never use the array index as a key. Never use
   `dangerouslySetInnerHTML`.
6. Domain logic stays pure and framework-free (see `src/domain/AGENTS.md`).
7. All code, comments, UI strings, test names and docs are in English.

## Forbidden patterns — ESLint fails the build on each of these

- `gridfs-stream` or `multer-gridfs-storage` (use presigned R2/S3 uploads).
- Legacy `ReactDOM.render` / `hydrate` (use `createRoot` from `react-dom/client`).
- Firebase v8 namespaced or `firebase/compat/*` SDK (use the modular SDK).
- The Node `form-data` package in browser code (use native `FormData`).
- Any `herokuapp.com` URL, plaintext secret, private key or API key.

## Accessibility — WCAG 2.2 AA is a release gate

- Semantic HTML first (`<button>`, `<table>`, `<output>`, `<label>`); ARIA only
  when no native element exists.
- Every input has a visible `<label>`; errors are linked with
  `aria-describedby` and flagged with `aria-invalid`.
- Visible focus ring on every interactive element (SC 2.4.7, 2.4.11).
- Results are never conveyed by colour alone: show the letter and the word.
- The axe scan in `e2e/` must report **zero** violations.

## Testing rules

- Every bug fix starts with a test that reproduces the bug and fails. Name it
  `regression: <what broke>` and commit it together with the fix.
- Unit/component tests live in `tests/`; Playwright specs live in `e2e/`.
- Do not delete, skip (`.skip`, `.only`) or weaken a failing test to make CI green.

## Git

- Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `ci:`).
- One concern per commit. Never commit `.env*` files or secrets.
- Never use `--no-verify` or edit the CI workflow to skip a gate.

## Definition of done

`npm run ci` passes locally **and** the `Ex3 CI` GitHub Actions workflow is
green on the pushed commit.

## Boundaries — ask the human first

- Adding, removing or upgrading a dependency.
- Disabling a lint rule (inline disables need a one-line justification comment).
- Changing `.github/workflows/ex3-ci.yml` or any file outside `Ex3_W6/`.

## AI verification

Treat every AI suggestion as unverified until a type check, a test or the
official docs confirm it. Record each AI mistake you catch in
`AI_FAILURE_AUDIT.md` (symptom → root cause → fix → commit).