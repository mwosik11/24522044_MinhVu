# AGENTS.md — instructions for AI coding agents working on Bonus4_W6

Read `project-rules.md` first; every rule there is enforced by a test or lint rule, so a change that breaks one will fail CI.

## Layout
- `server/` — Express 5 API (`/api/v1/evidence`, `/api/v1/ai/summary`, `/api/health`), helmet 9, cors allowlist, multer 2 memory storage, express-rate-limit 8, Zod 4. Tests: Vitest + supertest.
- `client/` — React 19 + Vite 8 + TypeScript strict. Unit tests: Vitest + Testing Library (jsdom). E2E: Playwright + axe against the built client **served by the real server**.

## Commands (run before proposing a change)
```bash
cd server && npm ci && npm run typecheck && npm run lint && npm test && npm run build
cd ../client && npm ci && npm run typecheck && npm run lint && npm test && npm run build && npm run budget
npx playwright install chromium   # once
npm run e2e
```

## Do
- Add a failing test first for any security or a11y behaviour you change.
- Generate binary fixtures in code (`tests/fixtures.ts`, `e2e/helpers.ts`); do not commit binary files.
- Keep new colours as CSS custom properties in `client/src/index.css` and add the pair to `tests/contrast.test.ts`.

## Never
- Read `file.mimetype` to decide anything, or add a "file-type"-style package to replace the sniffer.
- Call `cors()` without an origin allowlist, set `Access-Control-Allow-Origin: *`, or enable credentials.
- Add `'unsafe-inline'` / `'unsafe-eval'` to the CSP or inline `style` attributes in JSX to "fix" a CSP error.
- `setState` per streamed token, or put the streaming text in an `aria-live` region.
- Use `outline: none` without a replacement focus style, or a target smaller than 44 px.
- Set `NODE_ENV` for the E2E web server (it leaks into `vite build`; see AI_FAILURE_AUDIT F-02).