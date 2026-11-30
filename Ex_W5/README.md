# Ex_W5 — UIT-S3T Lab 5: Pure Reducer, Short-Video Reels, Real-Time & Agentic Web

Monorepo: `client/` (React 19 + Vite) và `server/` (Express 5 + Mongoose 8).

## 1. Cách nhận biết file thuộc bài nào
- Dòng đầu **mọi file code** có nhãn `[LAB5][Ex x.y]` hoặc `[LAB5][Sprint n]`.
- Liệt kê file của một bài: `grep -rn "\[LAB5\]\[Ex 2.1\]" client/src server/src`
- Giao diện có 3 tab ghi rõ **Sprint 1 / Sprint 2 / Sprint 3**.

## 2. Bảng ánh xạ Exercise → File

| Exercise | Nội dung | File |
|---|---|---|
| **Ex 0.1** | Pure `useReducer` + Split Context, ThemeToggle | `client/src/context/appReducer.js`, `client/src/context/AppProvider.jsx`, `client/src/components/ThemeToggle.jsx`, `client/src/data/evidenceSeed.js` |
| **Ex 0.2** | Zero-effect derived pagination, container queries | `client/src/components/EvidenceGrid.jsx` (+ `.css`), `EvidenceCard.jsx`, `FilterBar.jsx`, `Pagination.jsx`, `client/src/styles/global.css` |
| **Sprint 1** | Evidence Dashboard Shell | `client/src/App.jsx`, `client/src/components/TabNav.jsx` |
| **Ex 1.1** | 60fps reels, IntersectionObserver, CSS marquee | `client/src/components/ReelFeed.jsx`, `ReelCard.jsx`, `client/src/styles/Reels.css`, `client/src/lib/api.js` |
| **Ex 1.2** | Express 5 + Mongoose 8 atomic `$inc` | `server/src/models/EvidenceReel.js`, `server/src/routes/reels.js`, `server/src/app.js`, `server/scripts/seed.js` |
| **Sprint 2** | Atomic petition counter | `client/src/components/EndorseButton.jsx` |
| **Ex 2.1** | WebSocket không leak + Firebase v10 | `client/src/hooks/useRealtimeRoom.js`, `useRoomHistory.js`, `useAuthSync.js`, `client/src/lib/firebase.js`, `client/src/components/AuthButton.jsx` |
| **Ex 2.2** | Change Streams + token-verified API | `server/src/models/Message.js`, `server/src/routes/messages.js`, `server/src/middleware/verifyFirebaseToken.js`, `server/src/lib/firebaseAdmin.js`, `server/src/realtime/*`, `server/src/index.js` |
| **Sprint 3** | Real-time chat workspace | `client/src/components/ChatWorkspace.jsx` (+ `.module.css`), `client/src/lib/chatApi.js` |
| **Ex 3.1** | WebMCP read-only tool | `client/src/lib/modelContext.js`, `client/src/hooks/useEvidenceMcp.js`, `client/src/components/AgentStatus.jsx` |
| **Ex 3.2** | Consent gate, llms.txt, thay styled-components/phosphor | `client/src/lib/consent.js`, `client/src/components/ConsentDialog.jsx` (+ `.css`), `client/src/hooks/useWebMcpChatTools.js`, `client/public/llms.txt`, `client/public/robots.txt`, `client/src/dev/webmcpMock.js (dev only, bật bằng ?mock-webmcp)` |

Governance: `project-rules.md`, `TASK_DECOMPOSITION.md`, `AI_FAILURE_AUDIT.md`, `.env.example` (client & server).

## 3. Chạy dự án
```bash
# Terminal 1 — server
cd server && cp .env.example .env   # điền MONGODB_URI, PUSHER_*, FIREBASE_*
npm install && npm run seed && npm run dev      # http://localhost:5000

# Terminal 2 — client
cd client && cp .env.example .env   # điền VITE_PUSHER_*, VITE_FIREBASE_*
npm install && npm run dev                      # http://localhost:5173
```
> Change Streams cần replica set → dùng MongoDB Atlas (M0 free).

## 4. Checklist kiểm chứng
| Sprint | Kiểm tra |
|---|---|
| 1 | React Profiler: đổi trang → `ThemeToggle` "Did not render". 375px không cuộn ngang. |
| 2 | 20 PATCH song song → `endorsements` tăng đúng 20. Reel ngoài viewport tự pause. |
| 3 | DevTools → Network → WS: 1 socket mở suốt 20 tin. POST thiếu token → 401. |
| 3.2 | Agent gọi `sendSupportMessage` → hiện dialog; Từ chối → không ghi DB. |

## 5. Ghi chú kỹ thuật (lệch so với slide và lý do)
- **Icons:** `lucide-react`; **styling:** CSS Modules + CSS thuần (không Tailwind, theo luật Lab 1).
- **WebMCP:** dùng `inputSchema` + `annotations.readOnlyHint`; `requestUserInteraction` nhận callback; feature-detect cả `document.modelContext` lẫn `navigator.modelContext` (xem AI_FAILURE_AUDIT #03).
- **Pusher event:** thống nhất `chat-message` (slide dùng lẫn lộn `new-message`).
- **ThemeToggle** không dùng `aria-pressed` vì nó cố ý không đọc state (để chứng minh Split Context); trạng thái theme thể hiện qua `data-theme`.