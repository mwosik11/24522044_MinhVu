# project-rules.md — Lab 5 · HW3 Multi-Room Real-Time Chat & Production Deploy (UIT S3T)

> Any AI assistant MUST read this file before proposing code changes.

## Stack
- Client: React 19 + Vite, plain CSS (container queries), pusher-js 8, Firebase JS SDK (modular, v10+), Zod 4.
- Server: Node >= 20.6, Express 5, Mongoose 8, pusher (server SDK), firebase-admin 13, Zod 4, express-rate-limit.
- Data: MongoDB **replica set** (Atlas) — required by Change Streams.

## Real-time
1. `useRealtimeRoom(roomId)` dependencies are `[roomId, dispatch]` ONLY. Never put `messages` (or any state array) in the dependency list.
2. Incoming events are dispatched (`MESSAGE_RECEIVED`) — the reducer merges by `_id`, so echoes of our own messages never duplicate.
3. Cleanup is mandatory: `channel.unbind_all()`, `pusher.unsubscribe(name)`, `pusher.connection.unbind_all()`, `pusher.disconnect()`.
4. Exactly ONE WebSocket per signed-in tab, verified in DevTools → Network → WS across 20 messages.
5. Channels are **private** (`private-room-<roomId>`); subscriptions are signed by `POST /api/pusher/auth` behind the Firebase guard.
6. The REST API only persists. Broadcasting happens in the scoped Change Stream (`insert` + our room ids), with backoff reconnect and resume tokens.

## Auth & security
7. Firebase **modular** SDK only (`initializeApp`, `getAuth`, `signInWithPopup`, `onIdTokenChanged`). The v8 namespace API (`firebase.auth()`) is forbidden.
8. Every message read/write and every channel authorization goes through `verifyFirebaseToken` → HTTP 401 on a missing/invalid token.
9. Identity (`senderUid`, `senderName`) comes from the verified token, never from the request body (strict Zod schema rejects unknown keys).
10. Secrets (`PUSHER_SECRET`, DB password) only in server env. Client env holds public identifiers only. `.env*` git-ignored; only `.env.example` committed.

## React & UI
11. Pure reducer + split `AppStateContext` / `AppDispatchContext`; `App` reads no state; the composer is memoized and does not re-render when messages arrive.
12. Layout uses `@container` (600px) — not viewport media queries; the drawer state is driven by `aria-expanded` on the toggle.
13. WCAG 2.2 AA: targets >= 44×44px, bubble contrast >= 4.5:1, `role="log"` + `aria-live="polite"`, Lighthouse Accessibility >= 95.
14. Chat text is rendered as plain text — `dangerouslySetInnerHTML` is forbidden.

## Agentic
15. `sendSupportMessage` (WebMCP) is registered only while signed in, annotated `consequentialHint: true`, and every call waits for the on-page consent dialog.

## Git
16. Conventional Commits; one commit = one task in `TASK_DECOMPOSITION.md`.