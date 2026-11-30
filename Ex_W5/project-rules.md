# project-rules.md — UIT-S3T Lab 5 (Ex_W5)

> Every AI assistant MUST read this file before proposing any code change.

1. **Stack:** React 19 + Vite (client), Express 5 + Mongoose 8 (server), Node 22 LTS, ES Modules.
2. **State:** pure `useReducer` (no side effects inside the reducer) + Split Context (`AppStateContext` / `AppDispatchContext`).
3. **Zero redundant useEffect:** filter / sort / pagination are derived state computed during render (`useMemo` when needed).
4. **Mandatory cleanup:** every effect that opens a resource (fetch, IntersectionObserver, Pusher, Firebase listener, WebMCP tool) must return a cleanup; fetch uses `AbortController`.
5. **WebSocket:** dependencies are only `[roomId, dispatch]`; cleanup order is `unbind_all → unsubscribe → disconnect`. Never put the `messages` array in the deps.
6. **Backend:** async/await only; no Mongoose callbacks and no `useNewUrlParser/useUnifiedTopology` flags; counters are incremented with `$inc` only.
7. **Secrets:** only in `.env` (server) and `VITE_*` (client, public keys only). Never commit `.env`.
8. **Firebase v10+ Modular API** (`initializeApp`, `getAuth`). The v8 namespace (`firebase.auth()`) is forbidden.
9. **WebMCP:** feature-detect `modelContext`; mutating tools must go through `client.requestUserInteraction()`; unregister tools on unmount.
10. **A11y:** semantic HTML, `<label>` bound with `useId`, touch targets ≥ 44×44px, contrast ≥ 4.5:1, respect `prefers-reduced-motion`.
11. **Forbidden:** class components, `defaultProps`, index/`Math.random()` keys, `innerHTML`/`dangerouslySetInnerHTML`, `alert/confirm`, `keyCode`, `react-ticker`, MUI v4, `styled-components`, `phosphor-react`.
12. **Git:** one commit = one sub-task in `TASK_DECOMPOSITION.md`, following Conventional Commits.
13. **Language:** all code, comments, UI strings and documentation are written in English.