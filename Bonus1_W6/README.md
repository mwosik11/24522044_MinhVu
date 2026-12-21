# Bonus1_W6 — Optimistic UI, Idempotency & Offline Queue

Lab 6 · Bonus Homework 1 (slide 36) · UIT S3T. A small social feed that stays correct on flaky networks and under double-submit races, built with React 19, Express 5, Mongoose 9 (MongoDB), Pusher, IndexedDB and Firebase Auth.

| Slide 36 problem | What this project does |
|---|---|
| **Duplicate cards** (optimistic insert + Pusher broadcast) | One `crypto.randomUUID()` per submit travels through `useOptimistic`, the POST, MongoDB and Pusher; cards are merged by `clientRequestId` (server > outbox > optimistic), so there is always exactly one card. |
| **Ghost rollback** (timeouts, dropped TCP) | 12 s timeout → the post goes to the outbox and is retried with the **same** id (the server answers with a cached 200). Permanent rejections roll the card back, restore the text and show an alert; queued posts can be retried or discarded. |
| **Double-submit races** | `useRef` guard + disabled button on the client; unique index `{ authorUid, clientRequestId }` + replay/409 on the server. |
| **Offline** | IndexedDB outbox with a visible **Pending Sync** badge, flushed automatically on the window `online` event. |

## Quick start

```bash
cd Bonus1_W6
npm ci
cp .env.example .env      # then fill MONGODB_URI (and optionally Pusher / Firebase)
npm run dev               # API :4000 + Vite :5173 → http://localhost:5173
```

No MongoDB at hand? `npm run dev:memory` runs the same Express app with an in-memory repository (data is lost on restart).

### Auth modes
- **Demo** (`VITE_DEMO_MODE=true`, `ALLOW_DEMO_AUTH=true`): no login, author `demo-user`. The API ignores this mode when `NODE_ENV=production`.
- **Firebase** (`VITE_DEMO_MODE=false`, `ALLOW_DEMO_AUTH=false`): an email/password sign-in form appears; each write sends `Authorization: Bearer <Firebase ID token>`, verified by firebase-admin (`FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY`, or `FIREBASE_SERVICE_ACCOUNT_JSON`). While signed out the composer is disabled and queued posts wait; after a session expires (401) the post is kept and replayed once you sign in again.

### Realtime
Set `PUSHER_*` (server) and `VITE_PUSHER_KEY` / `VITE_PUSHER_CLUSTER` (client). Open two browsers: a post from one appears once in the other. Without Pusher the REST flow and the outbox still work.

## Architecture

```text
submit ─ crypto.randomUUID() ─┬─ useOptimistic → card "Pending Sync"
                              └─ POST /api/v2/posts ─ Zod ─ auth ─ PostService
                                   ├─ found + same hash  → 200 replay (Idempotency-Replayed: true)
                                   ├─ found + other hash → 409 IDEMPOTENCY_KEY_REUSED
                                   ├─ insert             → 201 + Pusher "post:created"
                                   └─ E11000 (race)      → read winner → 200 replay / 409
network error / timeout / 5xx / 429 / 401 ─→ IndexedDB outbox ─→ "online" event → replay (same id)
POST response · Pusher event · outbox replay ─→ mergeFeedPost (by clientRequestId) → one card
```

Design notes:
- The unique index is scoped to `authorUid`, so two users can never collide on a UUID, and it is built (`PostModel.init()`) before the server listens.
- The payload hash makes key reuse with different content a 409 instead of silently returning an unrelated post.
- Replays re-broadcast to Pusher on purpose: consumers deduplicate, and it repairs a broadcast that failed after the commit.
- The outbox pauses on transient errors (order kept, no hammering) and skips permanently rejected entries, so one bad post never blocks the others. It only replays posts written by the signed-in user.
- **Mongoose 9 instead of 8:** every Mongoose 8 release pins MongoDB driver 6.x, which carries a critical advisory fixed only in driver ≥ 7.8 ([GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c), SRV records can redirect traffic — Atlas `mongodb+srv://` URIs use SRV). Schema, `unique` index, `init()` and E11000 handling are unchanged.

## Verification

```bash
npm run typecheck
npm run lint
npm test                          # 43 tests, no database or network needed
npm run build
npm audit                         # 0 vulnerabilities
npx playwright install chromium
npm run e2e                       # 6 real-browser tests
MONGODB_TEST_URI="mongodb://127.0.0.1:27017" npm run test:integration   # real MongoDB, throwaway DB
```

| Test | Proves |
|---|---|
| `server/src/services/postService.test.ts` | create vs replay, 409 on changed payload, E11000 race recovery, Pusher outage isolation |
| `server/src/routes/posts.test.ts` | HTTP contract: 201 → 200 + header, 10 parallel → 1 row, 409, per-author scope, 400 details, malformed JSON, production ignores demo auth, no `requestHash` leak |
| `server/src/runtimeImports.test.ts` | every server module loads under the **real Node ESM loader** (catches imports that Vitest tolerates but `npm run dev` rejects) |
| `server/src/middleware/auth.test.ts` | Firebase token accepted / forged → 401, demo only outside production, Bearer beats demo |
| `server/src/services/mongoosePostRepository.integration.test.ts` | **real MongoDB**: index `uniq_author_request` is unique, 20 concurrent identical writes → 1 document, raw duplicate → E11000 (runs in CI against a `mongo:8` service) |
| `client/src/lib/offlineQueue.test.ts` | IndexedDB persistence, order, failure metadata, needs-attention flag, survives reload |
| `client/src/lib/outboxSync.test.ts` | same id on replay, pause on transient errors, no head-of-line blocking |
| `client/src/lib/feedMerge.test.ts` | POST + Pusher echo → 1 card, no downgrade |
| `client/src/hooks/usePusherPosts.test.tsx` | single subscription, Zod-validated payloads, teardown |
| `client/src/App.test.tsx` | optimistic → synced, same-tick double submit → 1 request, rollback + restored text, offline → `online` → replay, discard, signed-out and other-account posts not replayed |
| `e2e/feed.spec.ts` (Playwright) | optimistic card, dblclick burst → 1 row, **ghost write** (server commits, response dropped → retry with same id → still 1 row), offline/online with IndexedDB, HTTP 201/200/409, axe WCAG 2.2 AA |

CI: `.github/workflows/bonus1-w6-ci.yml` (repository root) runs all of the above, including the integration test against MongoDB 8.

## Files
- `TASK_DECOMPOSITION.md` — slide 36 → tasks → implementation → proof
- `project-rules.md` — rules and what enforces each
- `AGENTS.md` — instructions for AI coding agents
- `AI_FAILURE_AUDIT.md` — defects found in the AI-generated first version and how they were fixed
- `GIT_COMMIT_PLAN.md` — commit-by-commit plan
