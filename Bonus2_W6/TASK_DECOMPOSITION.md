# Task decomposition — Bonus Homework 2 (slide 37)

"Advanced A2: Dual-Database Polyglot Bridge — PostgreSQL + MongoDB."

| # | Slide requirement | Task | Implementation | Proof |
|---|---|---|---|---|
| T1 | Users, Roles & RBAC in PostgreSQL (Prisma): normalized `users`, `roles`, `user_roles` with indexed foreign keys | Relational identity schema | `prisma/schema.prisma`, `prisma/migrations/20261221000000_init/migration.sql` (composite PKs, FK indexes, `ON DELETE RESTRICT`) | `postgres.int.test.ts` (orphan/duplicate/restrict), CI `db:drift` |
| T2 | RBAC enforced for the API | Firebase identity → PostgreSQL permissions | `src/middleware/firebaseAuth.ts`, `src/middleware/requirePermission.ts`, `src/services/rbac.ts`, seed/provision scripts | `http.test.ts` (401/403), `rbac.test.ts`, `api.int.test.ts` |
| T3 | Moderation audit log: immutable, append-only, **parameterized SQL inserts**, composite index **(target_id, action_timestamp)** | Ledger | `src/services/auditLog.ts` (`$queryRaw` tagged template), triggers in the migration | `postgres.int.test.ts` (hostile text stays data, UPDATE/DELETE/TRUNCATE rejected, `EXPLAIN` uses the index) |
| T4 | Posts, Reels & Streak feed in MongoDB 8 (Mongoose): **indexed createdAt**, **clientRequestId deduplication** | Content models + idempotent repository | `src/mongo/models/*`, `src/services/contentRepository.ts` | `mongoModels.test.ts`, `mongo.int.test.ts` (5 concurrent retries → 1 doc), `http.test.ts` (201 / 200 replay) |
| T5 | **fullDocument change stream listener piping to Pusher channels** | Realtime bridge | `src/realtime/changeStreamBridge.ts`, `mongoSources.ts`, `publisher.ts` | `changeStreamBridge.test.ts`, `mongo.int.test.ts` (insert + update events) |
| T6 | Redis rate limit: **atomic sliding window INCR and EXPIRE** securing **`/api/v2/media/sign`** | Quota + signed upload | `src/services/mediaRateLimiter.ts` (Lua), `src/services/mediaSigner.ts`, `src/routes/media.ts` | `rateLimiter.test.ts`, `redis.int.test.ts` (10 of 50 concurrent), `http.test.ts` (429/503), `mediaSigner.test.ts` |
| T7 | Redis optional (in-memory store) | Dev fallback, fail closed in production | `createMemoryMediaQuota`, `createFailClosedQuota`, `loadConfig` | `env.test.ts`, `rateLimiter.test.ts` |
| T8 | Run and verify everything | Composition, local services, CI | `src/app.ts`, `src/server.ts`, `docker-compose.yml`, `.github/workflows/bonus2-w6-ci.yml` | CI job "Lint, unit and live-database tests" |
| T9 | Show the bridge working end to end | Smoke test of the real server + live Pusher viewer | `scripts/smoke.mjs` (`npm run smoke`), `demo/realtime-viewer.html`, CI step "Smoke test the real server" | CI: `npm start` in production mode → smoke checks → `[change-stream:posts] insert` logged → graceful SIGTERM |

## Acceptance checklist
- [x] `npm ci`, lint, typecheck, build, `npm audit` (0 vulnerabilities)
- [x] 60 unit tests
- [x] PostgreSQL + Redis + API integration tests against live PostgreSQL 16 and Redis 7 (local run)
- [x] MongoDB Change Stream integration tests — 4/4 in CI (MongoDB 8 replica set)
- [x] `db:drift` — "No difference detected" in CI
- [ ] Real server smoke test (production mode, live services, Change Stream log, SIGTERM) — CI step "Smoke test the real server"
