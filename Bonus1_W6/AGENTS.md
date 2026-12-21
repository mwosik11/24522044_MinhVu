# AGENTS.md — instructions for AI coding agents working on Bonus1_W6

Read `project-rules.md` first; each rule is enforced by a test, lint rule or CI step.

## Commands (all from `Bonus1_W6/`)
```bash
npm ci
npm run typecheck && npm run lint && npm test && npm run build
npx playwright install chromium && npm run e2e           # real browser, in-memory API
MONGODB_TEST_URI=mongodb://127.0.0.1:27017 npm run test:integration   # real MongoDB
```

## Layout
- `shared/postContract.ts` — Zod contract shared by browser and API.
- `server/src` — Express 5 app (`app.ts`), idempotent `PostService`, Mongoose model + repository, Firebase/demo auth, Pusher broadcaster, `memoryServer.ts` (dev/E2E only).
- `client/src` — React 19 app: `App.tsx` (useOptimistic composer), `hooks/usePostFeed.ts` (feed + outbox), `lib/outboxSync.ts`, `lib/offlineQueue.ts` (IndexedDB), `lib/feedMerge.ts`, `lib/auth.ts`.
- `e2e/` — Playwright specs.

## Do
- Keep the same `clientRequestId` for every retry of a post.
- Add a test that fails without your change (the existing double-submit and head-of-line tests were mutation-checked).
- Classify new error types explicitly as transient or permanent in `isRetryable`.

## Never
- Replace the unique index with a "find then insert" check.
- Generate a new UUID inside a retry, a render or a Pusher handler.
- Put Firebase Admin credentials or any secret in a `VITE_*` variable.
- `setState` an incoming Pusher post without going through `mergeFeedPost`.
- Commit `.env`, `node_modules/`, `dist/`, `playwright-report/`, `test-results/`.
