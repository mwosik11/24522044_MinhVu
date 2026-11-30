# project-rules.md — UIT-S3T Lab 5 (Ex_W5)

> Mọi AI assistant PHẢI đọc file này trước khi đề xuất bất kỳ thay đổi code nào.

1. **Stack:** React 19 + Vite (client), Express 5 + Mongoose 8 (server), Node 22 LTS, ES Modules.
2. **State:** `useReducer` thuần (reducer không side-effect) + Split Context (`AppStateContext` / `AppDispatchContext`).
3. **Zero redundant useEffect:** filter / sort / pagination là derived state, tính trong render (`useMemo` khi cần).
4. **Cleanup bắt buộc:** mọi effect mở tài nguyên (fetch, IntersectionObserver, Pusher, Firebase listener, WebMCP tool) phải trả về cleanup; fetch dùng `AbortController`.
5. **WebSocket:** dependency chỉ `[roomId, dispatch]`; cleanup theo thứ tự `unbind_all → unsubscribe → disconnect`. Không bao giờ đưa mảng `messages` vào deps.
6. **Backend:** async/await, cấm callback Mongoose và cờ `useNewUrlParser/useUnifiedTopology`; counter chỉ tăng bằng `$inc`.
7. **Bí mật:** chỉ nằm trong `.env` (server) và `VITE_*` (client, chỉ key public). Không commit `.env`.
8. **Firebase v10+ Modular** (`initializeApp`, `getAuth`). Cấm namespace v8 (`firebase.auth()`).
9. **WebMCP:** feature-detect `modelContext`; tool ghi dữ liệu phải qua `client.requestUserInteraction()`; gỡ tool khi unmount.
10. **A11y:** HTML ngữ nghĩa, `<label>` gắn `useId`, touch target ≥ 44×44px, contrast ≥ 4.5:1, tôn trọng `prefers-reduced-motion`.
11. **Cấm:** class component, `defaultProps`, key bằng index/`Math.random()`, `innerHTML`/`dangerouslySetInnerHTML`, `alert/confirm`, `keyCode`, `react-ticker`, MUI v4, `styled-components`, `phosphor-react`.
12. **Git:** mỗi commit = 1 sub-task trong `TASK_DECOMPOSITION.md`, theo Conventional Commits.