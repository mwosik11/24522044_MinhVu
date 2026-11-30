# AI_FAILURE_AUDIT.md — Lab 5

> Các lỗi dưới đây được phát hiện khi đối chiếu code contract (sinh bởi AI) trong slide Lab 5 với hành vi thực tế.
> **Bổ sung thêm lỗi bạn tự gặp khi làm** — giảng viên sẽ hỏi trực tiếp.

## Failure #01 — Lệch tên event Pusher (mất tin nhắn âm thầm)
- **Code AI:** server `trigger(..., 'chat-message', ...)` (Ex 2.2) nhưng hook client `bind('new-message', ...)` (Slide 26).
- **Hậu quả:** không có lỗi nào trên console, client không bao giờ nhận tin.
- **Phát hiện:** Pusher Debug Console thấy event `chat-message` tới channel nhưng UI không cập nhật.
- **Sửa:** dùng một hằng `CHAT_EVENT = 'chat-message'` ở `server/src/realtime/pusher.js` và `client/src/hooks/useRealtimeRoom.js`.

## Failure #02 — Stale closure trong useRealtimeRoom(roomId, onMessage)
- **Code AI (Ex 2.1):** `useEffect(() => { channel.bind('chat-message', onMessage) }, [roomId])`.
- **Hậu quả:** `onMessage` bị đóng băng ở lần render đầu; nếu thêm `onMessage` vào deps thì socket reconnect mỗi render (leak).
- **Phát hiện:** React DevTools + Network WS thấy socket mở/đóng liên tục khi thêm deps.
- **Sửa:** hook lấy `dispatch` (ổn định) từ `AppDispatchContext`, deps `[roomId, dispatch]`, reducer `APPEND_MESSAGE` dedupe theo `_id`.

## Failure #03 — API WebMCP bị "ảo giác"
- **Code AI:** `parameters: {...}`, `readOnlyHint` đặt ở top-level, `import { client } from '@webmcp/runtime'`, `requestUserInteraction({ reason })`, chỉ dùng `navigator.modelContext`.
- **Thực tế (spec WebMCP):** dùng `inputSchema` (JSON Schema), `annotations.readOnlyHint`, `client` là tham số thứ 2 của `execute`, `requestUserInteraction(callback)`; spec mới đặt API ở `document.modelContext`. Trình duyệt không tự validate input.
- **Sửa:** `client/src/lib/modelContext.js` (feature-detect 2 vị trí, gỡ bằng AbortSignal + `unregisterTool`), tự validate input trong `execute`.

## Failure #04 — PATCH endorse trả 500 khi id sai định dạng
- **Code AI (Ex 1.2):** gọi thẳng `findByIdAndUpdate(req.params.id, ...)`.
- **Hậu quả:** `/api/v2/reels/abc/endorse` → `CastError` → HTTP 500 (lẽ ra là lỗi client).
- **Phát hiện:** gọi thử bằng curl, xem log server.
- **Sửa:** `mongoose.isValidObjectId()` → 400 trước khi truy vấn.