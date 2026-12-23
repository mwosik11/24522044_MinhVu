# Project rules — Bonus2_W6

Each rule names what enforces it.

## Data ownership
| # | Rule | Enforced by |
|---|---|---|
| D1 | PostgreSQL owns users, roles, permissions, assignments and the moderation ledger; MongoDB owns posts, reels, streaks; Redis only holds quota counters. | module boundaries (`src/services/*`) |
| D2 | No implied cross-database transaction. A future flow touching both stores needs an outbox/saga design first. | review, `AGENTS.md` |
| D3 | Schema changes go through `prisma/schema.prisma` **and** a migration; they must not drift. | CI `npm run db:drift` |
| D4 | The ledger is append-only: no update/delete code, and DB triggers reject UPDATE/DELETE/TRUNCATE. | `postgres.int.test.ts` |
| D5 | Ledger rows are written with a parameterized INSERT (`$queryRaw` tagged template) — never `$queryRawUnsafe` with user input. | code review, `postgres.int.test.ts` (hostile text) |
| D6 | Every content write is idempotent: posts/reels by `(authorUid, clientRequestId)`, streaks by `sourceMatchId`, backed by unique indexes created at startup. | `mongo.int.test.ts`, `mongoModels.test.ts` |
| D7 | Change Streams only on a replica set / sharded cluster; startup refuses a standalone server. | `connectMongo`, `mongoModels.test.ts` |

## Security
| # | Rule | Enforced by |
|---|---|---|
| S1 | Protected routes verify the Firebase ID token; UID, role and actor are never read from the request. | `http.test.ts`, strict Zod objects |
| S2 | Permissions are resolved from PostgreSQL per request; unknown/deactivated → 403; exact match or `*`, no prefix inheritance. | `rbac.test.ts`, `postgres.int.test.ts` |
| S3 | Privileged roles are assigned only by `user:provision … --allow-privileged`. Seeding never creates users. | `rbac.test.ts` |
| S4 | Media: allow-listed types and sizes; the presigned PUT signs `content-type` + `content-length`; TTL 30–900 s; secrets server-side only. | `mediaSigner.test.ts`, `http.test.ts` |
| S5 | Content media URLs must point at `CDN_PUBLIC_BASE_URL`. | `http.test.ts` |
| S6 | Quota: atomic Lua (INCR + PEXPIRE), keyed by verified UID; production requires Redis and fails closed (503). | `redis.int.test.ts`, `env.test.ts`, `http.test.ts` |
| S7 | CORS deny-by-default; Docker ports on 127.0.0.1; request ids are sanitised. | `http.test.ts`, `docker-compose.yml` |
| S8 | Never commit `.env`; never log tokens, URLs with passwords, signed URLs or secrets; config errors never echo values. | `.gitignore`, `env.test.ts` |

## Code
| # | Rule | Enforced by |
|---|---|---|
| C1 | Strict TypeScript (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`); ESLint with zero warnings. | `npm run typecheck`, `npm run lint` |
| C2 | No import-time side effects: config is parsed by `loadConfig()`, clients are created by the composition root (`server.ts`, scripts). | `env.test.ts`, unit tests run without databases |
| C3 | Routes are factories with injected dependencies; Express 5 async errors go to one error handler (4xx for client errors, 500 without details). | `http.test.ts` |
| C4 | Prisma 7 client is imported from `src/generated/prisma`, never `@prisma/client`; no GridFS. | ESLint `no-restricted-imports` |
| C5 | Diagnostics use `console.warn`/`console.error` only. | ESLint `no-console` |
| C6 | A test must fail without the change it covers; integration claims only after the command ran. | review |
