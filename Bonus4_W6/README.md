# Bonus4_W6 — Advanced Security, Magic-Byte Sniffing & INP Hardening

Lab 6 · Bonus Homework 4 (slide 39) · UIT S3T · #JusticeForHimassTanVuu evidence vault.

A small full-stack app that takes a "working student app" to an enterprise-ready release:

- **Backend hardening** (`server/`, Express 5): uploads are identified by their **magic bytes**, never by the client's `file.mimetype`; polyglots/executables are rejected; strict CSP, HSTS preload, `nosniff`, exact-origin CORS allowlist, rate limiting, sandboxed re-serving of uploads.
- **Frontend hardening** (`client/`, React 19): AI token streaming batched per `requestAnimationFrame` + `startTransition` (INP-safe), WCAG 2.2 AA / European Accessibility Act dark theme (44 px targets, ≥ 4.5:1 contrast, visible focus rings, no keyboard traps).

## Run locally
```bash
# terminal 1 — API on :4000
cd server && npm ci && cp .env.example .env && npm run dev
# terminal 2 — client on :5173 (proxies /api → :4000)
cd client && npm ci && npm run dev
```
Open http://localhost:5173 — upload a JPEG/PNG/WebP, try renaming an `.html` or `.exe` to `.png`, then generate the AI summary and click "Đánh dấu quan trọng" while it streams.

Production-like single origin (what E2E uses):
```bash
cd client && npm run build
cd ../server && PORT=4100 SERVE_CLIENT_DIR=../client/dist CLIENT_ORIGINS=http://localhost:4100 npm start
```

## Quality gates
| Gate | Command | Result |
|------|---------|--------|
| Server types / lint / tests / build | `cd server && npm run typecheck && npm run lint && npm test && npm run build` | 43 tests ✓ |
| Client types / lint / tests / build | `cd client && npm run typecheck && npm run lint && npm test && npm run build` | 37 tests ✓ |
| Bundle budget (≤ 110 kB gzip) | `cd client && npm run budget` | 92.5 kB ✓ |
| E2E + axe (built client on the real server) | `cd client && npx playwright install chromium && npm run e2e` | 13 tests ✓ |
| CI | `.github/workflows/bonus4-w6-ci.yml` | all of the above on push/PR touching `Bonus4_W6/**` |

## How each requirement is met
| Slide 39 requirement | Where | Proof |
|---|---|---|
| Magic-byte sniffing (JPEG `FF D8 FF`, PNG `89 50 4E 47`, + WebP) | `server/src/security/magicBytes.ts` | `server/tests/magicBytes.test.ts` |
| Reject spoofable `file.mimetype` | `server/src/routes/evidence.ts` + ESLint ban | HTML-as-PNG → 415 via UI **and** direct request (`e2e/security.spec.ts`) |
| Strict CSP · HSTS preload · nosniff | `server/src/security/headers.ts` | header tests; injected inline `<script>` does not execute |
| Granular CORS allowlist | `server/src/security/cors.ts` | foreign origin → no ACAO header, writes 403 |
| INP-safe token streaming | `client/src/lib/tokenBatcher.ts`, `client/src/hooks/useTokenStream.ts` | ≤ 1 render per animation frame (e.g. 121 tokens → 53–61 renders depending on the machine; naive: 121); worst interaction < 200 ms at 4× CPU throttle |
| 44×44 px targets | `client/src/index.css` (`--target`) | E2E bounding-box scan of every control |
| Contrast ≥ 4.5:1 | `client/src/index.css` tokens | `client/tests/contrast.test.ts` reads the real CSS |
| Focus-visible rings · no keyboard traps | `:focus-visible`, skip link, native `<dialog>` | `client/e2e/a11y.spec.ts` + axe WCAG 2.2 AA: 0 violations |

## Files
- `project-rules.md` — the rules and the test/lint that enforces each one
- `AGENTS.md` — instructions for AI coding agents
- `TASK_DECOMPOSITION.md` — slide 39 → task → verification
- `AI_FAILURE_AUDIT.md` — AI failures hit during the build and how they were fixed

## API
| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | `{ ok: true }` |
| POST | `/api/v1/evidence` | multipart field `image`, ≤ 5 MB → 201 `{ id, type, bytes, width, height, sha256, url }` · 415 spoof · 413 too big · 429 rate limit · 403 foreign origin |
| GET | `/api/v1/evidence/:id` | sniffed `Content-Type`, `nosniff`, `CSP: default-src 'none'; sandbox` |
| GET | `/api/v1/ai/summary` | Server-Sent Events: `data: {"t":"…"}` per token, then `event: done` |