# Project rules — S3T Pulse (each rule names what enforces it)

| # | Rule | Enforced by |
|---|---|---|
| R1 | TypeScript strict everywhere (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), zero `any`. | `tsconfig.base.json`, ESLint `no-explicit-any`, `check_guardrails` EXPLICIT_ANY |
| R2 | One set of Zod contracts (`packages/contracts`): the API parses every body and every response; the web parses every response and every Pusher payload. | `send()`/`parseBody()` in `apps/api/src/routes/respond.ts`, `apps/web/src/lib/api.ts`, `api.test.ts` (off-contract → 500 / 502) |
| R3 | Every mutating route has the Firebase Bearer guard and answers 401 without a valid ID token. | `requireAuth` in routes, `api.test.ts` (6 routes × anonymous/forged), CI `probe_api_auth` against the real server, `check_guardrails` UNGUARDED_MUTATION |
| R4 | Zero RAM media: files go browser → R2 by presigned PUT (signed Content-Type + Content-Length); the API never parses file bytes. | ESLint bans `multer`, 32 kB JSON limit, `api.test.ts` (64 kB body → 400) |
| R5 | Writes are idempotent: `clientRequestId` unique indexes (posts, reels), `matchId` (matches/streaks), `$ne` guard on evidence, `(petitionId, uid)` on signatures. | `mongo.int.test.ts` (concurrent retries → one document) |
| R6 | Counters and the league table change atomically: `$inc` inside multi-document transactions. | `mongo.int.test.ts` (20 + 10 concurrent signatures, rollback on unknown opponent) |
| R7 | Realtime = MongoDB Change Streams (`fullDocument: updateLookup`) → Pusher; resume token after delivery, bounded retries, signer uids never broadcast. | `changeStreams.test.ts`, `mongo.int.test.ts` |
| R8 | WCAG 2.2 AA: landmarks, skip link, 44 px targets, visible focus, ≥ 4.5:1 contrast, no keyboard traps (`inert` drawer), text (not colour) for status. | Playwright + axe on every route (desktop + mobile), Lighthouse accessibility ≥ 95, `jsx-a11y` strict |
| R9 | Agents: browser mutations need `requestUserInteraction` consent; the MCP audit agent is read-only and bounded by `stopWhen`. | `webmcp.test.tsx`, `webmcp.spec.ts`, `agent.test.ts` |
| R10 | Integrity penalty items never appear: credentials, Heroku URLs, gridfs-stream. Test fixtures build look-alike values at runtime. | `scan_secrets` + `check_guardrails` in CI, ESLint `no-restricted-*` |
| R11 | Secrets only in `.env` (gitignored) or the hosting dashboards; the web bundle only receives `VITE_*` public values. | `.gitignore`, `render.yaml` `sync: false`, `config.ts` |
| R12 | Observability: Sentry error boundary + React 19 root error hooks + route `errorElement`; Core Web Vitals via `browserTracingIntegration`; API errors to Sentry. | `main.tsx`, `observability/sentry.ts`, `apps/api/src/server.ts` |
