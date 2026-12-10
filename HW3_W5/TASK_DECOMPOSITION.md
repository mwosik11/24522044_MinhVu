# TASK_DECOMPOSITION.md — HW3 Multi-Room Real-Time Chat & Production Deploy

| # | Task | Contract / Acceptance | Commit |
|---|------|-----------------------|--------|
| T-01 | Project rules & WBS | `project-rules.md`, this file, `.gitignore` | `docs(hw3): add project rules, task decomposition and gitignore` |
| T-02 | Server scaffold | Express 5, Mongoose 8, fail-fast env (6 keys), ZodError → 422, `GET /api/health` | `chore(hw3-server): scaffold Express 5 + Mongoose 8 with env guard and error pipeline` |
| T-03 | Rooms & model | 2 rooms, normalized `Message` (roomId, text, senderUid, senderName, via, timestamps) | `feat(hw3-server): add room directory and normalized message model` |
| T-04 | Auth guard | `verifyFirebaseToken` → 401 missing/invalid; project-ID-only Admin init | `feat(hw3-server): add firebase id token bearer guard` |
| T-05 | Chat REST | history (cursor), post (strict Zod, sanitize, identity from token), rate limits | `feat(hw3-server): add token-guarded room history and message endpoints` |
| T-06 | Channel auth | `POST /api/pusher/auth`: 401 / 403 foreign channel / signed auth | `feat(hw3-server): add pusher private channel authorization` |
| T-07 | Change Stream | scoped insert pipeline → Pusher, backoff reconnect, resume token, graceful shutdown | `feat(hw3-server): broadcast inserts through a scoped change stream` |
| T-08 | Server tests | 7 tests pass with `npm test` | `test(hw3-server): cover auth guard, routes, channel auth and change stream` |
| T-09 | Client scaffold | Vite React 19, port 5175, `/api` proxy, env template, tokens | `chore(hw3-client): scaffold Vite React 19 client with tokens and env template` |
| T-10 | Agent discovery | `public/llms.txt`, strict `robots.txt` | `feat(hw3-client): publish llms.txt and robots.txt` |
| T-11 | State | Split Context, id-based merge (no duplicate echoes) | `feat(hw3-client): add split-context chat reducer with id-based merge` |
| T-12 | Auth | Firebase modular SDK, `onIdTokenChanged` + token cache, auth gate (CLS ≈ 0) | `feat(hw3-client): add firebase modular google sign-in and auth gate` |
| T-13 | Real-time | `useRealtimeRoom` [roomId, dispatch] + full teardown, history loader | `feat(hw3-client): add leak-free realtime room hook and history loader` |
| T-14 | Workspace | `@container` 600px drawer (`aria-expanded`), log region, memo composer | `feat(hw3-client): add container-query chat workspace with accessible drawer` |
| T-15 | WebMCP | `sendSupportMessage` + consent gate, registered only while signed in | `feat(hw3-agent): add consent-gated sendSupportMessage webmcp tool` |
| T-16 | Docs | `AI_FAILURE_AUDIT.md`, `README.md` (deploy guide) | `docs(hw3): add ai failure audit and deploy guide` |
| T-17 | Deploy | Atlas + Render + Vercel live, URLs in README | `docs(hw3): record live deployment urls` |