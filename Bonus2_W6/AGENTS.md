# AGENTS.md — instructions for coding agents working on Bonus2_W6

Read `project-rules.md` and `TASK_DECOMPOSITION.md` first. Stay inside `Bonus2_W6/` and `.github/workflows/bonus2-w6-ci.yml`.

## Commands (from `Bonus2_W6/`)
```bash
npm ci                                  # postinstall = prisma generate
npm run lint && npm run typecheck && npm test && npm run build
docker compose up -d && npm run db:deploy && npm run db:seed
npm run test:integration                # needs DATABASE_URL, MONGODB_URI, REDIS_URL
```

## Layout
- `prisma/` — schema + hand-reviewed migration (triggers live only in SQL). `prisma.config.ts` holds the datasource URL.
- `src/config/env.ts` — `loadConfig()`; no import-time throw.
- `src/db/` — Prisma 7 client with `@prisma/adapter-pg`, Mongo connect + replica-set check, Redis client.
- `src/services/` — RBAC, audit ledger, content repository, quota, S3 signer (pure, injectable).
- `src/realtime/` — Change Stream bridge, Mongo sources, Pusher publisher.
- `src/routes/`, `src/app.ts` — HTTP factories; `src/server.ts` — composition root.
- `tests/` — unit tests with fakes; `tests/integration/` — live databases.

## Do
- Change the schema with `npx prisma migrate dev --name <change>` and commit the migration together with `schema.prisma`.
- Keep request schemas strict (`z.strictObject`) and derive identity from `req.principal`.
- Add a unit test for every route behaviour and an integration test for every database guarantee.

## Never
- Add update/delete methods for `moderation_audit_logs`, or build SQL by string concatenation.
- Fall back to unlimited media signing, or to the memory quota in production.
- Replace Change Streams with polling or run them against a standalone `mongod`.
- Assign `moderator`/`admin` from seeding or from an API call.
- Commit `.env`, `src/generated/`, or run `git add .` from the repository root.
