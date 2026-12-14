# TASK_DECOMPOSITION.md — HW1_W6

Homework 1 (Lab 6): #JusticeForHimassTanVuu Media Social Platform.
Each task was specified first (contract), generated atomically, verified (typecheck + lint + tests), then committed on its own.

| # | Task | Contract / acceptance check | Commit message |
| --- | --- | --- | --- |
| T-01 | Governance docs | rules, agent contract, WBS exist before any code | `docs(hw1): add project rules, AGENTS.md and task decomposition` |
| T-02 | Server scaffold + env | `loadEnv` fails fast; R2/Cloudinary config is a discriminated union | `chore(server): scaffold Express 5 + TS strict API with validated env` |
| T-03 | Post model + repository | `timestamps`, index `{createdAt:-1}`, unique `{authorUid, clientRequestId}`, E11000 race handled | `feat(server): add Mongoose 8 Post model, Zod schemas and repository` |
| T-04 | Auth guard | missing/invalid Bearer → 401, verifier reason never leaked | `feat(server): add Firebase Bearer token guard and error handler` |
| T-05 | Signed upload | MIME ∉ {jpeg,png,webp} or size > 5MB → 400; R2 URL TTL 120 s signs content-type + content-length | `feat(server): add POST /api/v2/media/sign for R2 and Cloudinary` |
| T-06 | Posts API | GET public newest-first; POST 201 new / 200 replay; foreign mediaUrl → 400; Pusher broadcast once | `feat(server): add posts API with idempotent create and Pusher delta` |
| T-07 | App composition | helmet, CORS allowlist, 16 kb JSON limit, JSON 404, graceful shutdown | `feat(server): compose app with security middleware and bootstrap` |
| T-08 | Server tests | 65 Vitest + Supertest cases green | `test(server): cover auth guard, media signing, posts API and hardening` |
| T-09 | Client scaffold | React 19, TS strict, ESLint bans legacy APIs, bundle secret scan | `chore(client): scaffold React 19 + Vite + TS strict client` |
| T-10 | Client contracts | Zod for env/REST/Pusher; `res.ok` always checked; magic-byte check; XHR progress | `feat(client): add Zod contracts, API client and direct upload helpers` |
| T-11 | Auth | `onAuthStateChanged` subscribed once and cleaned up | `feat(client): add Firebase modular auth provider and auth bar` |
| T-12 | Feed state | reducer: delta merge dedup by `_id`, optimistic add/confirm/fail/retry/dismiss | `feat(client): add feed reducer, usePusherDelta and useSocialFeed` |
| T-13 | Post stream | `<article>`, `<button aria-pressed>`, `key={post._id}`, skeleton/error/empty states | `feat(client): add accessible EvidencePostCard and PostStream` |
| T-14 | Stories | derived from feed, native `<dialog>`, arrow keys, focus returns to opener | `feat(client): add stories carousel with native dialog viewer` |
| T-15 | Upload form | native form `onSubmit`, `useId` labels, progress bar, cancel, optimistic card | `feat(client): add evidence upload form with progress and optimistic publish` |
| T-16 | App shell | `createRoot` + `StrictMode`, skip link, 375 px responsive, 44 px targets | `feat(client): compose app shell with createRoot and global styles` |
| T-17 | Client tests | 69 tests incl. axe-core on card, stories, form | `test(client): cover feed, upload, auth and accessibility` |
| T-18 | Docs | README run guide, AI failure audit | `docs(hw1): add README and AI failure audit` |

Rule: one task per commit; every commit passes `typecheck`, `lint` and the tests that exist at that point.