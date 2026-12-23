# Git Commit Plan — Bonus2_W6

Run every command **from inside `Bonus2_W6/`**. Commit 12 adds the workflow at the repository root (`../.github/workflows/`), the only place GitHub runs it. Stage only the listed paths; never `git add .`, and never commit `.env`, `node_modules/` or `src/generated/` (all gitignored).

Every commit was replayed in a clean repository and passes the check shown (integration suites against live PostgreSQL and Redis; the MongoDB suite runs in CI).

| # | Commit message | Files |
|---:|---|---|
| 1 | `docs(bonus2): add task decomposition, enforced project rules and agent contract` | `TASK_DECOMPOSITION.md`, `project-rules.md`, `AGENTS.md` |
| 2 | `feat(db): normalized PostgreSQL RBAC schema and append-only audit migration` | `prisma/schema.prisma`, `prisma/migrations/migration_lock.toml`, `prisma/migrations/20261221000000_init/migration.sql`, `prisma.config.ts` |
| 3 | `chore(bonus2): scaffold Prisma 7 and Mongoose 9 workspace with lockfile, lint and local services` | `.gitignore`, `.env.example`, `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `vitest.integration.config.ts`, `eslint.config.js`, `docker-compose.yml` |
| 4 | `feat(config): validate environment lazily and add database connection factories` | `src/config/env.ts`, `src/db/prisma.ts`, `src/db/mongo.ts`, `src/db/redis.ts`, `tests/env.test.ts` |
| 5 | `feat(auth): verify Firebase tokens and resolve RBAC permissions from PostgreSQL` | `src/types/express.d.ts`, `src/middleware/firebaseAuth.ts`, `src/middleware/requirePermission.ts`, `src/services/rbac.ts`, `src/scripts/rbacCatalogue.ts`, `src/scripts/seedRbac.ts`, `src/scripts/provisionUser.ts`, `tests/rbac.test.ts` |
| 6 | `feat(audit): write the moderation ledger with parameterized SQL inserts` | `src/services/auditLog.ts`, `tests/integration/postgres.int.test.ts` |
| 7 | `feat(mongo): model posts, reels and streaks with createdAt and clientRequestId indexes` | `src/mongo/models/Post.ts`, `src/mongo/models/Reel.ts`, `src/mongo/models/StreakSnapshot.ts`, `src/services/contentRepository.ts`, `tests/mongoModels.test.ts` |
| 8 | `feat(realtime): pipe fullDocument Change Streams to Pusher channels with bounded retries` | `src/realtime/publisher.ts`, `src/realtime/changeStreamBridge.ts`, `src/realtime/mongoSources.ts`, `tests/changeStreamBridge.test.ts` |
| 9 | `feat(media): atomic Redis INCR/PEXPIRE sliding window and size-bound presigned uploads` | `src/services/mediaRateLimiter.ts`, `src/services/mediaSigner.ts`, `tests/rateLimiter.test.ts`, `tests/mediaSigner.test.ts`, `tests/integration/redis.int.test.ts` |
| 10 | `feat(api): expose /api/v2 routes with strict validation and graceful startup` | `src/routes/validation.ts`, `src/routes/content.ts`, `src/routes/moderation.ts`, `src/routes/media.ts`, `src/app.ts`, `src/server.ts`, `tests/helpers.ts`, `tests/http.test.ts` |
| 11 | `test(integration): cover Change Streams, deduplication and the live API` | `tests/integration/mongo.int.test.ts`, `tests/integration/api.int.test.ts` |
| 12 | `ci(bonus2): run lint, tests, drift check and live PostgreSQL, MongoDB and Redis suites` | `../.github/workflows/bonus2-w6-ci.yml` |
| 13 | `docs(bonus2): document architecture, verification and AI failure audit` | `README.md`, `AI_FAILURE_AUDIT.md`, `GIT_COMMIT_PLAN.md` |

## Commands

### 1. docs(bonus2)
```bash
git add TASK_DECOMPOSITION.md project-rules.md AGENTS.md
git commit -m "docs(bonus2): add task decomposition, enforced project rules and agent contract"
```

### 2. feat(db)
```bash
git add prisma/schema.prisma prisma/migrations/migration_lock.toml prisma/migrations/20261221000000_init/migration.sql prisma.config.ts
git commit -m "feat(db): normalized PostgreSQL RBAC schema and append-only audit migration"
```

### 3. chore(bonus2)
```bash
npm ci   # exact versions from package-lock.json; postinstall runs prisma generate
npm run typecheck && npm run lint
git add .gitignore .env.example package.json package-lock.json tsconfig.json tsconfig.build.json vitest.config.ts vitest.integration.config.ts eslint.config.js docker-compose.yml
git commit -m "chore(bonus2): scaffold Prisma 7 and Mongoose 9 workspace with lockfile, lint and local services"
```

### 4. feat(config)
```bash
npm run typecheck && npm run lint && npm test
git add src/config/env.ts src/db/prisma.ts src/db/mongo.ts src/db/redis.ts tests/env.test.ts
git commit -m "feat(config): validate environment lazily and add database connection factories"
```

### 5. feat(auth)
```bash
npm run typecheck && npm run lint && npm test
git add src/types/express.d.ts src/middleware/firebaseAuth.ts src/middleware/requirePermission.ts src/services/rbac.ts src/scripts/rbacCatalogue.ts src/scripts/seedRbac.ts src/scripts/provisionUser.ts tests/rbac.test.ts
git commit -m "feat(auth): verify Firebase tokens and resolve RBAC permissions from PostgreSQL"
```

### 6. feat(audit)
```bash
npm run typecheck && npm run lint && npm test
npm run test:integration   # optional: needs docker compose up -d + npm run db:deploy
git add src/services/auditLog.ts tests/integration/postgres.int.test.ts
git commit -m "feat(audit): write the moderation ledger with parameterized SQL inserts"
```

### 7. feat(mongo)
```bash
npm run typecheck && npm run lint && npm test
git add src/mongo/models/Post.ts src/mongo/models/Reel.ts src/mongo/models/StreakSnapshot.ts src/services/contentRepository.ts tests/mongoModels.test.ts
git commit -m "feat(mongo): model posts, reels and streaks with createdAt and clientRequestId indexes"
```

### 8. feat(realtime)
```bash
npm run typecheck && npm run lint && npm test
git add src/realtime/publisher.ts src/realtime/changeStreamBridge.ts src/realtime/mongoSources.ts tests/changeStreamBridge.test.ts
git commit -m "feat(realtime): pipe fullDocument Change Streams to Pusher channels with bounded retries"
```

### 9. feat(media)
```bash
npm run typecheck && npm run lint && npm test
npm run test:integration   # optional: needs docker compose up -d + npm run db:deploy
git add src/services/mediaRateLimiter.ts src/services/mediaSigner.ts tests/rateLimiter.test.ts tests/mediaSigner.test.ts tests/integration/redis.int.test.ts
git commit -m "feat(media): atomic Redis INCR/PEXPIRE sliding window and size-bound presigned uploads"
```

### 10. feat(api)
```bash
npm run typecheck && npm run lint && npm test && npm run build
git add src/routes/validation.ts src/routes/content.ts src/routes/moderation.ts src/routes/media.ts src/app.ts src/server.ts tests/helpers.ts tests/http.test.ts
git commit -m "feat(api): expose /api/v2 routes with strict validation and graceful startup"
```

### 11. test(integration)
```bash
npm run typecheck && npm run lint && npm test
npm run test:integration   # optional: needs docker compose up -d + npm run db:deploy
git add tests/integration/mongo.int.test.ts tests/integration/api.int.test.ts
git commit -m "test(integration): cover Change Streams, deduplication and the live API"
```

### 12. ci(bonus2)
```bash
git add ../.github/workflows/bonus2-w6-ci.yml
git commit -m "ci(bonus2): run lint, tests, drift check and live PostgreSQL, MongoDB and Redis suites"
```

### 13. docs(bonus2)
```bash
npm run typecheck && npm run lint && npm test && npm run build
git add README.md AI_FAILURE_AUDIT.md GIT_COMMIT_PLAN.md
git commit -m "docs(bonus2): document architecture, verification and AI failure audit"
```

Before each commit, `git diff --cached --name-only` must list exactly the files above.

After the last commit: `git push`, check *Bonus 2 Polyglot Bridge CI* in GitHub Actions, then record the fix hashes in `AI_FAILURE_AUDIT.md` and commit `docs(bonus2): record fix commit hashes in AI failure audit`.

## Follow-up: end-to-end proof (after commits 1–14 are on `main`)

```bash
npm run lint && npm test

git add scripts/smoke.mjs package.json ../.github/workflows/bonus2-w6-ci.yml
git commit -m "test(smoke): boot the real server in production mode in CI and verify the Change Stream log"

git add demo/realtime-viewer.html
git commit -m "feat(demo): live viewer for Change Stream deltas on the Pusher content channels"

git add README.md TASK_DECOMPOSITION.md GIT_COMMIT_PLAN.md
git commit -m "docs(bonus2): document the end-to-end demo and smoke test"
```

