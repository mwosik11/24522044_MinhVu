# Project rules — Bonus1_W6

Every rule names the check that enforces it, so breaking a rule fails a command, not just a review.

## Idempotency (server)
| # | Rule | Enforced by |
|---|------|-------------|
| S1 | Every create request carries a client-generated `clientRequestId` (UUID v4); the server never invents one. | Zod `CreatePostSchema` (`z.string().uuid()`), `posts.test.ts` 400 case |
| S2 | Uniqueness is guaranteed by the MongoDB index `uniq_author_request` `{ authorUid, clientRequestId }`, never by a read-before-write check alone. | integration test (index + 20 concurrent writes), `postService.test.ts` race test |
| S3 | The index is built before the API accepts traffic (`PostModel.init()` before `listen()`). | `server/src/index.ts` |
| S4 | Exact retry → HTTP 200 with the stored post and `Idempotency-Replayed: true`; same key + different payload → HTTP 409 `IDEMPOTENCY_KEY_REUSED`. | `posts.test.ts`, E2E |
| S5 | A Pusher failure never turns a committed write into an error; replays re-broadcast (consumers deduplicate). | `postService.test.ts` › Pusher outage |
| S6 | `requestHash` and other internals never leave the server. | `posts.test.ts` |
| S7 | Demo identity only when `NODE_ENV !== 'production'` and `ALLOW_DEMO_AUTH=true`; a Bearer token always wins. Firebase Admin credentials are server-side env only. | `auth.test.ts` |

## Client
| # | Rule | Enforced by |
|---|------|-------------|
| C1 | One `crypto.randomUUID()` per user action, created in the submit handler, reused for every retry of that post. | `App.test.tsx`, E2E ghost-write test (same id twice) |
| C2 | Cards are keyed and merged by `clientRequestId`, never by array index; a confirmed post is never downgraded. | `feedMerge.test.ts` |
| C3 | Double submits are blocked by a ref guard **and** a disabled button. | `App.test.tsx` same-tick test |
| C4 | Transient failures (offline, timeout, 5xx, 408/425/429, 401/no session) go to the IndexedDB outbox; permanent ones (400, 409…) roll back with an explicit alert and restore the text. | `App.test.tsx`, `outboxSync.test.ts` |
| C5 | The outbox replays oldest-first, pauses on transient errors, skips entries that need attention, and only replays entries of the signed-in author. | `outboxSync.test.ts`, `App.test.tsx` identity tests |
| C6 | Pusher payloads are Zod-validated; the subscription is torn down on unmount. | `usePusherPosts.test.tsx` |
| C7 | Only public values in `VITE_*`; the Firebase SDK is lazy-loaded (demo mode never downloads it). | `vite-env.d.ts`, build output (`firebase-*.js` chunk) |
| C8 | Accessible UI: labelled controls, `role="alert"` / `role="status"` messages, 44 px targets, visible focus. | ESLint jsx-a11y, E2E axe (WCAG 2.2 AA) |

## Repository hygiene
| # | Rule | Enforced by |
|---|------|-------------|
| R1 | No GridFS, no body-parser. | ESLint `no-restricted-imports` |
| R2 | `.env` is never committed; `.env.example` documents every variable. | `.gitignore` |
| R3 | Dependencies stay free of known high/critical advisories; installs come from `package-lock.json`. | `npm audit` in CI, `npm ci` |
| R4 | Server code must load under Node's own ESM loader, not only under Vitest/Vite: import CommonJS packages' extras (e.g. `mongoose.models`) from the default export. | `server/src/runtimeImports.test.ts` |
