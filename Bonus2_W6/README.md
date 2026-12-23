# Bonus2_W6 — Dual-Database Polyglot Bridge (PostgreSQL + MongoDB)

Lab 6 · Bonus Homework 2 (slide 37) · UIT S3T. One Express 5 API, each data domain in the engine that fits it:

| Data domain | Engine | What is implemented (slide 37 → code) |
|---|---|---|
| Users, roles & RBAC | **PostgreSQL** · Prisma 7 | Normalized `users`, `roles`, `permissions`, `user_roles`, `role_permissions`; composite primary keys, indexed foreign keys with `ON DELETE RESTRICT` — `prisma/schema.prisma`, `src/services/rbac.ts` |
| Moderation audit log | **PostgreSQL** · Prisma 7 | Append-only ledger written by a **parameterized SQL INSERT**, composite index over **(`target_id`, `action_timestamp`)**, triggers that reject UPDATE/DELETE/TRUNCATE — `src/services/auditLog.ts`, migration |
| Posts, reels & streak feed | **MongoDB 8** · Mongoose 9 | Indexed `createdAt`, **`clientRequestId` deduplication** (unique index), **`fullDocument` Change Stream listener piped to Pusher channels** — `src/mongo/models/*`, `src/realtime/*` |
| Rate limit & quota (optional) | **Redis** (in-memory fallback in dev) | **Atomic sliding window with INCR + PEXPIRE** in one Lua script, protecting **`POST /api/v2/media/sign`** — `src/services/mediaRateLimiter.ts` |

PostgreSQL and MongoDB never share a transaction. Each write goes to the store that owns it; the Change Stream is the event boundary for MongoDB content.

## Architecture

```text
 client ──Bearer <Firebase ID token>──►  Express 5  /api/v2
                                          │  createFirebaseAuth  → verify token (firebase-admin, project id only)
                                          │  requirePermission    → PostgreSQL: user → roles → permissions (default deny)
             ┌────────────────────────────┼──────────────────────────────┬─────────────────────────────┐
             ▼                            ▼                              ▼                             ▼
   /posts /reels /streaks        /moderation/audit                /media/sign                    /healthz
   MongoDB (Mongoose 9)          PostgreSQL (Prisma 7)            Redis Lua quota → S3/R2       pg · mongo · redis
   unique clientRequestId        INSERT … RETURNING ($1…$7)       presigned PUT (type+size      · pusher state
             │                   triggers: no UPDATE/DELETE        are signed headers)
             │ Change Streams (replica set, fullDocument: updateLookup)
             ▼
   startChangeStreamBridge ──► Pusher  channel content-posts | content-reels | content-streaks, event content-changed
   (resume token advances only after delivery · bounded publish retries · exponential reconnect 1 s → 30 s)
```

## Endpoints (`/api/v2`)

| Method | Path | Access | Result |
|---|---|---|---|
| GET | `/posts?limit=1..100` | public | latest posts |
| POST | `/posts` | `content:create` | **201** new · **200** + `Idempotent-Replay: true` for a repeated `clientRequestId` |
| GET | `/reels?limit=` | public | latest reels |
| POST | `/reels` | `content:create` | same deduplication as posts |
| GET | `/streaks` | public | latest snapshot per team |
| POST | `/streaks` | `streaks:write` | one snapshot per `sourceMatchId` |
| POST | `/moderation/audit` | `moderation:write` | appends an event; the actor is the verified user, never the body |
| GET | `/moderation/audit/:targetType/:targetId?take=` | `moderation:audit:read` | newest first |
| POST | `/media/sign` | `media:sign` | `{ method, uploadUrl, headers, publicUrl, key, expiresIn }`; **429** + `Retry-After` over quota; **503** if the quota store is down |

`mediaUrl` / `videoUrl` must start with `CDN_PUBLIC_BASE_URL/` (i.e. come from `/media/sign`). Images ≤ 5 MB (jpeg/png/webp), videos ≤ 50 MB (mp4/webm).

Roles from `npm run db:seed`: `member` (content:create, media:sign), `analyst` (streaks:write), `moderator` (+ moderation:write, moderation:audit:read), `admin` (`*`). Seeding never creates users.

## Run locally

Requirements: Node.js ≥ 22.12, Docker Desktop (or your own PostgreSQL, MongoDB **replica set** such as Atlas, and Redis).

```bash
cd Bonus2_W6
cp .env.example .env               # fill FIREBASE_PROJECT_ID, S3_* / CDN_PUBLIC_BASE_URL, optional PUSHER_*
docker compose up -d               # PostgreSQL 17, MongoDB 8 replica set rs0, Redis 7 (127.0.0.1 only)
docker compose ps                  # wait until all three are "healthy"
npm ci                             # also runs `prisma generate` (client in src/generated/prisma, gitignored)
npm run db:deploy                  # apply prisma/migrations
npm run db:seed                    # permissions + roles
npm run user:provision -- <firebase_uid> <email> "<name>" member
npm run user:provision -- <firebase_uid> <email> "<name>" moderator --allow-privileged
npm run dev                        # http://127.0.0.1:4100/healthz
```

Get a Firebase ID token from the front end (`await auth.currentUser.getIdToken()`) and call the API with `Authorization: Bearer <token>`. Every insert/update in `posts`, `reels`, `streaks` is logged as `[change-stream:…]` without Pusher, or sent to the Pusher channels when `PUSHER_*` is set.

## See it work end to end

1. Start **Docker Desktop**, run `docker compose up -d` and wait until `docker compose ps` shows the three services as `healthy`; then `npm run db:deploy && npm run db:seed` and `npm run dev` (see above). If a service is unreachable, `npm run dev` stops with `[startup] could not reach <service>`. If `docker compose up -d` reports `address already in use`, another local service owns that port: set `POSTGRES_PORT`, `MONGO_PORT` or `REDIS_PORT` in `.env` (e.g. `MONGO_PORT=27018`) and use the same port in the matching URL.
2. Open `demo/realtime-viewer.html` in a browser, enter the **public** `PUSHER_KEY` and cluster from `.env` (or pass `?key=…&cluster=ap1`), click **Connect**.
3. In another terminal: `npm run smoke -- --write` (uses `MONGODB_URI` from `.env`; plain `npm run smoke` runs only the HTTP checks).
   - every check prints `PASS`, and the smoke script writes one post straight into MongoDB;
   - the API terminal logs `[change-stream:posts] insert <id>` and the viewer shows the post in the **Posts** column within a second — the `fullDocument` Change Stream piped to the Pusher channel `content-posts`.
4. With a Firebase ID token (`await auth.currentUser.getIdToken()` in a signed-in front end) the protected routes work too, e.g.
   `curl -X POST http://127.0.0.1:4100/api/v2/media/sign -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"mimeType":"image/png","size":1024}'`
   returns a presigned R2 `PUT` URL; uploading with the returned headers puts the file behind `CDN_PUBLIC_BASE_URL`.

CI runs the same smoke test against the real `src/server.ts` in **production mode** (Redis required, memory quota disabled) and checks the Change Stream log line and a clean SIGTERM shutdown.

## Verification

| Command | Needs | Proves |
|---|---|---|
| `npm run lint` · `npm run typecheck` · `npm run build` | — | ESLint 10 clean, strict TypeScript, emits |
| `npm test` (60 tests) | — | 401/403 boundaries, strict payloads, idempotent replay, CDN-only media URLs, signed headers, sliding-window math + 429/503, Change Stream bridge (resume token, poison event, history lost, backoff, close), config validation, provisioning guard |
| `npm run db:validate` · `npm run db:drift` | PostgreSQL + `SHADOW_DATABASE_URL` | the migration SQL equals `schema.prisma` |
| `npm run test:integration` | the three URLs (each suite is skipped when its URL is unset) | **PostgreSQL**: RBAC joins, FK/PK/RESTRICT, parameterized INSERT with hostile text, UPDATE/DELETE/TRUNCATE rejected, planner uses `(target_id, action_timestamp)`; **Redis**: exactly 10 of 50 concurrent requests admitted, per-user keys, TTL, sliding, unavailable store; **MongoDB**: concurrent retries → 1 document, insert and `$inc` update arrive with `fullDocument`, one streak per match; **API**: real RBAC/audit/quota over HTTP |
| `npm run smoke [-- --write]` | a running server (`--write` / `SMOKE_MONGODB_URI` also writes one post to MongoDB) | `/healthz` with PostgreSQL/MongoDB/Redis up, public reads, 400 on bad input, 401 without/with a forged token on every protected route, `/api/v1` not served, a MongoDB write served by the API (and pushed through the Change Stream) |

GitHub Actions (`.github/workflows/bonus2-w6-ci.yml`) runs all of the above with PostgreSQL 17, Redis 7 and a MongoDB 8 replica set, then boots the real server for the smoke test.

## Security notes

- Firebase ID tokens are verified on every protected route; UID, role and actor are never taken from the request.
- Authorization lives in PostgreSQL; unknown or deactivated users get 403. Privileged roles require `--allow-privileged`.
- The ledger has no update/delete code path, and the database refuses them anyway.
- The presigned PUT signs `content-type` and `content-length`; storage credentials stay on the server. Responses carry `Cache-Control: no-store`.
- Production refuses to start without `REDIS_URL`; if Redis fails at runtime, signing fails closed (503).
- CORS is deny-by-default; Docker ports are bound to 127.0.0.1; `X-Request-Id` is accepted only if it matches `[A-Za-z0-9._-]{1,100}`.
- Limits: the resume token lives in memory (a restart resumes "from now"); several API replicas would need a persisted token or an outbox. Pusher delivery is best effort and clients must tolerate duplicates.

## Files

`demo/realtime-viewer.html` (live Pusher viewer) · `scripts/smoke.mjs` · `TASK_DECOMPOSITION.md` (slide 37 → task → proof) · `project-rules.md` · `AGENTS.md` · `AI_FAILURE_AUDIT.md` (defects found and fixed) · `GIT_COMMIT_PLAN.md`.
