# Ex_W5 — UIT-S3T Lab 5: Pure Reducer, Short-Video Reels, Real-Time & Agentic Web

Monorepo: `client/` (React 19 + Vite) and `server/` (Express 5 + Mongoose 8).

## 1. How to tell which file belongs to which exercise
- The **first line of every code file** carries a tag `[LAB5][Ex x.y]` or `[LAB5][Sprint n]`.
- List the files of one exercise: `grep -rn "\[LAB5\]\[Ex 2.1\]" client/src server/src`
- The UI has 3 tabs labelled **Sprint 1 / Sprint 2 / Sprint 3**.

## 2. Exercise → file map

| Exercise | Scope | Files |
|---|---|---|
| **Ex 0.1** | Pure `useReducer` + Split Context, ThemeToggle | `client/src/context/appReducer.js`, `client/src/context/AppProvider.jsx`, `client/src/context/appContext.js`, `client/src/components/ThemeToggle.jsx`, `client/src/data/evidenceSeed.js` |
| **Ex 0.2** | Zero-effect derived pagination, container queries | `client/src/components/EvidenceGrid.jsx` (+ `.css`), `EvidenceCard.jsx`, `FilterBar.jsx`, `Pagination.jsx`, `client/src/styles/global.css` |
| **Sprint 1** | Evidence Dashboard Shell | `client/src/App.jsx`, `client/src/components/TabNav.jsx` |
| **Ex 1.1** | 60fps reels, IntersectionObserver, CSS marquee | `client/src/components/ReelFeed.jsx`, `ReelCard.jsx`, `client/src/styles/Reels.css`, `client/src/lib/api.js` |
| **Ex 1.2** | Express 5 + Mongoose 8 atomic `$inc` | `server/src/models/EvidenceReel.js`, `server/src/routes/reels.js`, `server/src/app.js`, `server/scripts/seed.js` |
| **Sprint 2** | Atomic petition counter | `client/src/components/EndorseButton.jsx` |
| **Ex 2.1** | Leak-free WebSocket + Firebase v10 | `client/src/hooks/useRealtimeRoom.js`, `useRoomHistory.js`, `useAuthSync.js`, `client/src/lib/firebase.js`, `client/src/components/AuthButton.jsx` |
| **Ex 2.2** | Change Streams + token-verified API | `server/src/models/Message.js`, `server/src/routes/messages.js`, `server/src/middleware/verifyFirebaseToken.js`, `server/src/lib/firebaseAdmin.js`, `server/src/realtime/*`, `server/src/index.js` |
| **Sprint 3** | Real-time chat workspace | `client/src/components/ChatWorkspace.jsx` (+ `.module.css`), `client/src/lib/chatApi.js` |
| **Ex 3.1** | WebMCP read-only tool | `client/src/lib/modelContext.js`, `client/src/hooks/useEvidenceMcp.js`, `client/src/components/AgentStatus.jsx` |
| **Ex 3.2** | Consent gate, llms.txt, replacing styled-components/phosphor | `client/src/lib/consent.js`, `client/src/components/ConsentDialog.jsx` (+ `.css`), `client/src/hooks/useWebMcpChatTools.js`, `client/public/llms.txt`, `client/public/robots.txt`, `client/src/dev/webmcpMock.js` (dev only, enabled with `?mock-webmcp`) |

Governance: `project-rules.md`, `TASK_DECOMPOSITION.md`, `AI_FAILURE_AUDIT.md`, `.env.example` (client & server).

## 3. Running the project
```bash
# Terminal 1 — server
cd server && cp .env.example .env   # fill in MONGODB_URI, PUSHER_*, FIREBASE_*
npm install && npm run seed && npm run dev      # http://localhost:5001

# Terminal 2 — client
cd client && cp .env.example .env   # fill in VITE_PUSHER_*, VITE_FIREBASE_*
npm install && npm run dev                      # http://localhost:5173
```
> - Change Streams require a replica set → use MongoDB Atlas (free M0 tier).
> - The API runs on **port 5001** because macOS AirPlay Receiver occupies port 5000. The Vite dev server proxies `/api` to it.

## 4. Verification checklist
| Sprint | Check |
|---|---|
| 1 | React Profiler: changing page → `ThemeToggle` shows "Did not render". No horizontal scroll at 375px. |
| 2 | 20 parallel PATCH requests → `endorsements` increases by exactly 20. Off-screen reels pause automatically. |
| 3 | DevTools → Network → Socket: one open Pusher socket across 20 messages. POST without a token → 401. |
| 3.1 / 3.2 | Open `http://localhost:5173/?mock-webmcp`, then in the console: `__webmcp.list()`, `await __webmcp.call('searchEvidenceClips', { player: 'Himass' })`, `await __webmcp.call('sendSupportMessage', { roomId: 'appeal-hub', message: 'test' })` → consent dialog; Decline → nothing written to the DB. |

## 5. Technical notes (deviations from the slides and why)
- **Icons:** `lucide-react`; **styling:** CSS Modules + plain CSS (no Tailwind, per the Lab 1 rules).
- **WebMCP:** uses `inputSchema` + `annotations.readOnlyHint`; `requestUserInteraction` takes a callback; feature-detects both `document.modelContext` and `navigator.modelContext` (see AI_FAILURE_AUDIT #03).
- **Pusher event:** standardized on `chat-message` (the slides mix it with `new-message`).
- **ThemeToggle** has no `aria-pressed` because it intentionally does not read state (to prove Split Context); the theme state is reflected through `data-theme`.
- **StrictMode** in development mounts effects twice, so DevTools briefly shows one extra, already-closed Pusher socket. Only one socket stays open.