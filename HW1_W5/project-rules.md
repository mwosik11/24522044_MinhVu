# project-rules.md — Lab 5 · HW1 Telemetry Reels (UIT S3T)

> Any AI assistant MUST read this file before proposing code changes.

## Stack
- Client: React 19 + Vite, JavaScript ES2024, plain CSS (no UI kit).
- Server: Node >= 20.6, Express 5, Mongoose 8, ES Modules.

## State & React
1. Global state uses a pure `useReducer` split across `AppStateContext` / `AppDispatchContext`.
2. The reducer has NO side effects: no fetch, no localStorage, no `Date.now()`, no mutation.
3. Derived state (filtering, counts, badges) is computed during render (`useMemo` if needed) — syncing it with `useEffect` + `setState` is FORBIDDEN.
4. Every `useEffect` that subscribes to something (fetch, IntersectionObserver, timer, listener) MUST return a cleanup; fetches use `AbortController`.
5. Keys are always the stable `_id` — never the array index or `Math.random()`.

## Media & UI
6. Feed: `height: 100dvh`, `scroll-snap-type: y mandatory`, video `object-fit: cover`.
7. Autoplay via `IntersectionObserver({ threshold: 0.75 })`; `video.play().catch()` is mandatory.
8. `react-ticker`, MUI v4 and styled-components are banned → use CSS `@keyframes` + `translate3d`.
9. WCAG 2.2 AA: real `<button>` elements, `aria-pressed` on toggles, touch targets >= 44×44px, contrast >= 4.5:1, honour `prefers-reduced-motion`.

## Backend
10. No Mongoose callbacks and no `useNewUrlParser` / `useUnifiedTopology` flags.
11. Counters are incremented only with atomic `$inc` — `findById → ++ → save()` is forbidden.
12. Idempotency via the unique index `{ reelId, voterHash }`; E11000 → HTTP 409.
13. Query parameters must be whitelisted (NoSQL injection defence).
14. Secrets only via `process.env`; `.env` is git-ignored, only `.env.example` is committed.

## Git
15. Conventional Commits; one commit = one task in `TASK_DECOMPOSITION.md`.
16. Never paste the whole assignment into an AI at once; prompt one sub-task at a time.