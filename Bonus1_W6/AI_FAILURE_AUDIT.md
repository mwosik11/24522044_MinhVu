# AI Failure Audit — Bonus1_W6

Defects found when the AI-generated first version of this folder was actually installed, type-checked, tested and run in a browser. Every entry below was reproduced; none is hypothetical. The "Fix commit" column is filled in after the commits exist.

## A. Failures found and fixed

| ID | AI-generated output | How it was detected | Verified fix | Proof | Fix commit |
|----|---------------------|---------------------|--------------|-------|------------|
| F-01 | `server/src/index.ts` passed `process.env.MONGODB_URI` (type `string \| undefined`) into `mongoose.connect()` inside an async closure, and built the index through a string lookup `mongoose.model('Post').init()` | `npm run typecheck` → `TS2345` — so `npm run build` (which runs typecheck first) also failed | `requireEnv('MONGODB_URI')` returns a `string`; `PostModel.init()` imported directly so the unique index is built before `listen()`; graceful shutdown added | `npm run typecheck` clean, `npm run build` ✓ | _fill in_ |
| F-02 | Dependency set pinned to outdated majors (Mongoose 8 → MongoDB driver 6.20, Vitest 3, Vite 7, firebase-admin 13) | `npm audit` → **13 vulnerabilities (4 critical)**: driver SRV redirect GHSA-qmhq-mh7j-xr7c and reply leak GHSA-77w5-j825-v4qm, tinypool RCE GHSA-85c8-ppgw-ccpr, Vitest mocker path traversal GHSA-82fw-gwwq-j7x9, `uuid` bounds check | Upgraded to Mongoose 9.13, Vite 8.4, Vitest 5.1, @vitejs/plugin-react 6, firebase-admin 14.7, TypeScript 6.0; added `package-lock.json` (none existed, so installs were not reproducible) | `npm audit` → 0 vulnerabilities | _fill in_ |
| F-03 | Outbox flush did `break` on **any** error | Code review, then `outboxSync.test.ts` › "a permanently rejected entry (e.g. 409) does not block the posts queued after it" | A single 409/400 entry blocked every post queued after it forever (head-of-line blocking). New `drainOutbox()` stops only on transient errors; permanent errors flag the entry `needsAttention` and continue | Test fails if the old `break` is restored (mutation-checked) | _fill in_ |
| F-04 | Composer cleared the text **before** the request; on a permanent failure the optimistic card vanished and the text was gone | `App.test.tsx` › "rolls the optimistic card back, restores the text and shows an error alert" | Text is restored on non-retryable failure, error shown in `role="alert"` (the "Ghost Rollback" requirement of slide 36) | Test | _fill in_ |
| F-05 | Every pending card had a "Retry sync" button (even an in-flight optimistic one) and there was no way to discard a queued post | Browser walkthrough | Retry/Discard only on cards backed by an IndexedDB entry; per-card retry clears `needsAttention`; Discard removes the entry (explicit rollback) | `App.test.tsx` › "restores queued posts after a reload and lets the user discard one" | _fill in_ |
| F-06 | `mergeFeedPost` let any incoming pending copy replace an existing pending copy | `feedMerge.test.ts` › "an in-flight optimistic copy never hides the outbox copy that carries the error" | Rank-based merge: server-confirmed > outbox copy > in-flight optimistic copy | Test | _fill in_ |
| F-07 | Double-submit protection only tested by reasoning; `useRef` guard had no test | Mutation check: removing the guard still passed the click-based test (the cleared caption hid the bug) | Test submits the form twice in the same tick (no re-render in between), which only the ref guard can stop | Test fails without the guard (mutation-checked) | _fill in_ |
| F-08 | No HTTP-level, UI or real-database tests: the 201/200/409 contract and the unique index were never exercised end to end | Test inventory (8 unit tests only) | Added supertest route/auth tests, jsdom UI and Pusher-hook tests, Playwright E2E and a real-MongoDB integration test (run in CI against `mongo:8`) | 42 tests + 6 E2E + 3 integration | _fill in_ |
| F-09 | `index.html` had no icon → `favicon.ico` 404 in the console | Real Chrome run of the app | Inline empty icon | Console clean (only the expected offline fetch error) | _fill in_ |
| F-10 | Production auth relied on a global `window.__GET_FIREBASE_ID_TOKEN__` that nothing installed (no sign-in UI), and the API only accepted `FIREBASE_SERVICE_ACCOUNT_JSON` | Code review: with `VITE_DEMO_MODE=false` every write failed; the credentials used in Ex_W5/HW1_W6 are three variables | `lib/auth.ts` (lazy Firebase SDK, email/password sign-in, ID token per write), `AuthPanel`, API accepts `FIREBASE_PROJECT_ID/CLIENT_EMAIL/PRIVATE_KEY` | `auth.test.ts` | _fill in_ |
| F-11 | A missing session threw a plain `Error` and a 401 was "not retryable" | Reasoning + test: the post would be flagged as rejected and never synced | `AuthRequiredError` and 401 are transient: the post waits in the outbox and is replayed after sign-in | `App.test.tsx` › signed-out | _fill in_ |
| F-12 | The outbox replayed every queued entry under whoever was signed in | Test › "never replays another account's queued post" | Entries store `authorUid`; only the current user's entries are replayed | `App.test.tsx` | _fill in_ |
| F-13 | `usePusherPosts` wrote `ref.current` during render | `eslint-plugin-react-hooks` 7 (`react-hooks/refs`) | Ref updated in `useLayoutEffect`; still one subscription | `usePusherPosts.test.tsx` (rerender keeps 1 subscription) | _fill in_ |
| F-14 | No lint, no browser test and no CI for the folder | Inventory | ESLint flat config, Playwright E2E with an in-memory API (`memoryServer.ts`), GitHub Actions with a MongoDB service | `npm run lint`, `npm run e2e`, CI | _fill in_ |

## B. Verification checklist (slide 36)

- [x] Unique compound index exists before writes — `PostModel.init()` before `listen()`; integration test reads `collection.indexes()` (CI, MongoDB 8).
- [x] Identical `clientRequestId` + payload is replayed, not inserted twice — `posts.test.ts` (201 → 200, `createCalls === 1`).
- [x] Same ID with a different payload → HTTP 409 — `posts.test.ts`.
- [x] Concurrent duplicate-key race resolves to one document — `postService.test.ts`, `posts.test.ts` (10 parallel), integration test (20 parallel on real MongoDB).
- [x] A timed-out/offline client retries with the exact same request ID — `outboxSync.test.ts`, `App.test.tsx`.
- [x] Pusher event + POST response reconcile to one card — `feedMerge.test.ts`.
- [x] IndexedDB entries survive reload and are drained after `online` — `offlineQueue.test.ts`, `App.test.tsx`, and a real Chrome run (queue 1 → 0 after going back online, 2 cards after reload).
- [x] A confirmed post is never downgraded by a stale outbox entry — `feedMerge.test.ts`.
- [x] Firebase service credentials stay server-side — only `VITE_*` public values reach the bundle; `FIREBASE_SERVICE_ACCOUNT_JSON` is read by Express only.
- [x] Accessibility — axe-core (WCAG 2.2 AA) in the E2E suite with a synced and a pending card: 0 violations.
- [x] Ghost write (server commits, response lost) ends with one stored post — E2E `ghost write`.
