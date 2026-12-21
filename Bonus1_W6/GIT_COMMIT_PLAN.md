# Git Commit Plan — Bonus1_W6

Run every command **from inside `Bonus1_W6/`** (`cd Bonus1_W6` from the repository root). Commit 14 also adds the workflow at the repository root (`../.github/workflows/bonus1-w6-ci.yml`). Stage only the listed paths; never `git add .` (the repo contains stray `.DS_Store` files) and never commit `.env`, `node_modules/`, `dist/`, `playwright-report/` or `test-results/`.

Each commit was replayed in a clean repository and passes the check shown before it.

| # | Commit message | Files |
|---:|---|---|
| 1 | `chore(bonus1): scaffold workspace with patched dependencies, lockfile and lint rules` | `.gitignore`, `.env.example`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `eslint.config.js`, `tests/setup.ts`, `index.html` |
| 2 | `docs(bonus1): add task decomposition, enforced project rules and agent contract` | `TASK_DECOMPOSITION.md`, `project-rules.md`, `AGENTS.md` |
| 3 | `feat(contract): define validated post and idempotency schemas` | `shared/postContract.ts` |
| 4 | `feat(api): implement idempotent MongoDB post persistence with E11000 recovery` | `server/src/models/Post.ts`, `server/src/services/postService.ts`, `server/src/services/mongoosePostRepository.ts`, `server/src/testing/memoryPostRepository.ts`, `server/src/services/postService.test.ts` |
| 5 | `feat(auth): verify Firebase ID tokens and restrict demo identity to non-production` | `server/src/middleware/auth.ts`, `server/src/middleware/auth.test.ts` |
| 6 | `feat(api): expose posts endpoint with cached 200 replays, 409 conflicts and Pusher events` | `server/src/realtime/pusher.ts`, `server/src/routes/posts.ts`, `server/src/app.ts`, `server/src/index.ts`, `server/src/memoryServer.ts`, `server/src/routes/posts.test.ts` |
| 7 | `test(api): prove the unique index on a real MongoDB (opt-in integration test)` | `server/src/services/mongoosePostRepository.integration.test.ts` |
| 8 | `feat(client): typed posts API with timeout classification and lazy Firebase sign-in` | `client/src/vite-env.d.ts`, `client/src/lib/auth.ts`, `client/src/lib/api.ts`, `client/src/hooks/useSession.ts` |
| 9 | `feat(offline): persist failed post requests in an IndexedDB outbox` | `client/src/types/post.ts`, `client/src/lib/offlineQueue.ts`, `client/src/lib/offlineQueue.test.ts` |
| 10 | `feat(realtime): subscribe to validated Pusher post events with clean teardown` | `client/src/hooks/usePusherPosts.ts`, `client/src/hooks/usePusherPosts.test.tsx` |
| 11 | `feat(feed): reconcile optimistic posts and drain the outbox without head-of-line blocking` | `client/src/lib/feedMerge.ts`, `client/src/lib/feedMerge.test.ts`, `client/src/lib/outboxSync.ts`, `client/src/lib/outboxSync.test.ts`, `client/src/hooks/usePostFeed.ts` |
| 12 | `feat(ui): optimistic composer with sign-in, explicit rollback, retry and discard` | `client/src/components/AuthPanel.tsx`, `client/src/components/PostCard.tsx`, `client/src/App.tsx`, `client/src/main.tsx`, `client/src/styles.css` |
| 13 | `test(ui): cover double-submit, rollback, offline replay and identity rules in jsdom` | `client/src/App.test.tsx` |
| 14 | `test(e2e): verify ghost writes, offline sync and accessibility in Playwright and add CI` | `playwright.config.ts`, `e2e/feed.spec.ts`, `../.github/workflows/bonus1-w6-ci.yml` |
| 15 | `docs(bonus1): document architecture, verification and AI failure audit` | `README.md`, `AI_FAILURE_AUDIT.md`, `GIT_COMMIT_PLAN.md` |
| 16 | `fix(api): load mongoose.models via the default export so the server boots under Node ESM` | `server/src/models/Post.ts`, `server/src/runtimeImports.test.ts`, `AI_FAILURE_AUDIT.md`, `README.md`, `project-rules.md`, `GIT_COMMIT_PLAN.md` |

Commit 16 is a real fix found after commits 1–15 were pushed: `npm run dev` crashed with `SyntaxError: The requested module 'mongoose' does not provide an export named 'models'` (AI_FAILURE_AUDIT F-15).

## Commands

### 1. chore(bonus1)
```bash
npm ci   # exact versions from package-lock.json
npm run typecheck && npm run lint
git add .gitignore .env.example package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts eslint.config.js tests/setup.ts index.html
git commit -m "chore(bonus1): scaffold workspace with patched dependencies, lockfile and lint rules"
```

### 2. docs(bonus1)
```bash
npm run typecheck && npm run lint
git add TASK_DECOMPOSITION.md project-rules.md AGENTS.md
git commit -m "docs(bonus1): add task decomposition, enforced project rules and agent contract"
```

### 3. feat(contract)
```bash
npm run typecheck && npm run lint
git add shared/postContract.ts
git commit -m "feat(contract): define validated post and idempotency schemas"
```

### 4. feat(api)
```bash
npm run typecheck && npm run lint && npm test
git add server/src/models/Post.ts server/src/services/postService.ts server/src/services/mongoosePostRepository.ts server/src/testing/memoryPostRepository.ts server/src/services/postService.test.ts
git commit -m "feat(api): implement idempotent MongoDB post persistence with E11000 recovery"
```

### 5. feat(auth)
```bash
npm run typecheck && npm run lint && npm test
git add server/src/middleware/auth.ts server/src/middleware/auth.test.ts
git commit -m "feat(auth): verify Firebase ID tokens and restrict demo identity to non-production"
```

### 6. feat(api)
```bash
npm run typecheck && npm run lint && npm test
git add server/src/realtime/pusher.ts server/src/routes/posts.ts server/src/app.ts server/src/index.ts server/src/memoryServer.ts server/src/routes/posts.test.ts
git commit -m "feat(api): expose posts endpoint with cached 200 replays, 409 conflicts and Pusher events"
```

### 7. test(api)
```bash
npm run typecheck && npm run lint && npm test
git add server/src/services/mongoosePostRepository.integration.test.ts
git commit -m "test(api): prove the unique index on a real MongoDB (opt-in integration test)"
```

### 8. feat(client)
```bash
npm run typecheck && npm run lint
git add client/src/vite-env.d.ts client/src/lib/auth.ts client/src/lib/api.ts client/src/hooks/useSession.ts
git commit -m "feat(client): typed posts API with timeout classification and lazy Firebase sign-in"
```

### 9. feat(offline)
```bash
npm run typecheck && npm run lint && npm test
git add client/src/types/post.ts client/src/lib/offlineQueue.ts client/src/lib/offlineQueue.test.ts
git commit -m "feat(offline): persist failed post requests in an IndexedDB outbox"
```

### 10. feat(realtime)
```bash
npm run typecheck && npm run lint && npm test
git add client/src/hooks/usePusherPosts.ts client/src/hooks/usePusherPosts.test.tsx
git commit -m "feat(realtime): subscribe to validated Pusher post events with clean teardown"
```

### 11. feat(feed)
```bash
npm run typecheck && npm run lint && npm test
git add client/src/lib/feedMerge.ts client/src/lib/feedMerge.test.ts client/src/lib/outboxSync.ts client/src/lib/outboxSync.test.ts client/src/hooks/usePostFeed.ts
git commit -m "feat(feed): reconcile optimistic posts and drain the outbox without head-of-line blocking"
```

### 12. feat(ui)
```bash
npm run typecheck && npm run lint && npm test && npm run build
git add client/src/components/AuthPanel.tsx client/src/components/PostCard.tsx client/src/App.tsx client/src/main.tsx client/src/styles.css
git commit -m "feat(ui): optimistic composer with sign-in, explicit rollback, retry and discard"
```

### 13. test(ui)
```bash
npm run typecheck && npm run lint && npm test && npm run build
git add client/src/App.test.tsx
git commit -m "test(ui): cover double-submit, rollback, offline replay and identity rules in jsdom"
```

### 14. test(e2e)
```bash
npx playwright install chromium   # once
npm run typecheck && npm run lint && npm test && npm run e2e
git add playwright.config.ts e2e/feed.spec.ts ../.github/workflows/bonus1-w6-ci.yml
git commit -m "test(e2e): verify ghost writes, offline sync and accessibility in Playwright and add CI"
```

### 15. docs(bonus1)
```bash
npm run typecheck && npm run lint && npm test && npm run build
git add README.md AI_FAILURE_AUDIT.md GIT_COMMIT_PLAN.md
git commit -m "docs(bonus1): document architecture, verification and AI failure audit"
```

### 16. fix(api)
```bash
npm run typecheck && npm run lint && npm test
git add server/src/models/Post.ts server/src/runtimeImports.test.ts AI_FAILURE_AUDIT.md README.md project-rules.md GIT_COMMIT_PLAN.md
git commit -m "fix(api): load mongoose.models via the default export so the server boots under Node ESM"
```

After the last commit: `git push`, check the *Bonus1_W6 CI* run in GitHub Actions, then record the fix hashes in `AI_FAILURE_AUDIT.md` and commit `docs(bonus1): record fix commit hashes in AI failure audit`.
