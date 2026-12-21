# Task decomposition — Bonus Homework 1 (Slide 36)

"Advanced A1: Optimistic UI, Idempotency & Offline Queue — handling flaky networks and double-submit races in React 19 + Express 5."

## Failure modes named on the slide → task → implementation → proof

| ID | Slide failure mode / requirement | Implementation | Verification |
|----|----------------------------------|----------------|--------------|
| T1 | **Duplicate cards**: optimistic insert + Pusher broadcast render twice | `crypto.randomUUID()` per submit (`App.tsx`) travels in the optimistic card, the POST body, MongoDB and the Pusher payload; `mergeFeedPost` reconciles by `clientRequestId` with rank *server > outbox > optimistic* | `feedMerge.test.ts` (POST + Pusher echo → 1 card), `App.test.tsx`, E2E "one card, one row" |
| T2 | React 19 `useOptimistic` | `useOptimistic(posts, mergeFeedPost)` inside `startTransition` | `App.test.tsx` › Pending Sync → Synchronized |
| T3 | Pusher listener with clean teardown and validated payloads | `usePusherPosts`: one subscription, Zod `PostSchema.safeParse`, `unbind` + `unsubscribe` + `disconnect` on unmount, latest callback via ref (no re-subscribe) | `usePusherPosts.test.tsx` |
| T4 | **Double-submit races** | client: `useRef` guard + disabled button; server: unique index + replay | `App.test.tsx` same-tick double submit (mutation-checked), `posts.test.ts` 10 parallel requests → 1 row, E2E dblclick burst |
| T5 | Mongoose unique index on `clientRequestId` | `{ authorUid: 1, clientRequestId: 1 }` unique, built by `PostModel.init()` **before** `listen()` | integration test on real MongoDB (CI service container): index exists, 20 concurrent → 1 document, raw duplicate → E11000 |
| T6 | Express 5 short-circuits duplicates with a cached **HTTP 200** | `PostService.create`: lookup → replay (200 + `Idempotency-Replayed: true`); E11000 race recovered the same way; payload hash mismatch → **409** | `postService.test.ts`, `posts.test.ts`, E2E HTTP contract |
| T7 | **Ghost rollback**: timeouts / dropped TCP leave cards stuck | 12 s `AbortController` timeout → `NetworkError` → outbox; immediate replay with the **same** id; permanent errors roll the card back, restore the text, `role="alert"` banner | E2E "ghost write" (server commits, response dropped → 1 row), `App.test.tsx` rollback test |
| T8 | IndexedDB offline queue with a visible **Pending Sync** badge | `offlineQueue.ts` (store `post-outbox`, key `clientRequestId`), badge + Retry/Discard per card | `offlineQueue.test.ts` (persists across instances), E2E offline test reads IndexedDB directly |
| T9 | Automatic flush on the window `online` event | `usePostFeed` listens to `online`; `drainOutbox` oldest-first, stops on transient errors, skips permanently rejected entries (no head-of-line blocking) | `outboxSync.test.ts`, `App.test.tsx`, E2E offline → online |
| T10 | Authenticated writes | Firebase ID token verified by firebase-admin; demo identity only outside production; queued posts replay only for their own author | `auth.test.ts`, `App.test.tsx` identity tests |
| T11 | Quality gates | ESLint (typescript-eslint, react-hooks, jsx-a11y), Vitest, Playwright + axe, `npm audit`, GitHub Actions with a MongoDB service | `.github/workflows/bonus1-w6-ci.yml` |
