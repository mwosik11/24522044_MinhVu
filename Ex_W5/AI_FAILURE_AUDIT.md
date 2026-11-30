# AI_FAILURE_AUDIT.md — Lab 5

> The defects below were found by checking the AI-generated code contracts in the Lab 5 slides against real runtime behaviour.

## Failure #01 — Mismatched Pusher event name (messages silently lost)
- **AI code:** the server calls `trigger(..., 'chat-message', ...)` (Ex 2.2) but the client hook calls `bind('new-message', ...)` (Slide 26).
- **Impact:** no console error at all, yet the client never receives a message.
- **Detection:** the Pusher Debug Console showed `chat-message` events reaching the channel while the UI never updated.
- **Fix:** a single constant `CHAT_EVENT = 'chat-message'` in `server/src/realtime/pusher.js` and `client/src/hooks/useRealtimeRoom.js`.

## Failure #02 — Stale closure in useRealtimeRoom(roomId, onMessage)
- **AI code (Ex 2.1):** `useEffect(() => { channel.bind('chat-message', onMessage) }, [roomId])`.
- **Impact:** `onMessage` is frozen at the first render; adding `onMessage` to the deps instead reconnects the socket on every render (leak).
- **Detection:** React DevTools + the Network → Socket panel showed sockets opening and closing repeatedly once the dependency was added.
- **Fix:** the hook takes the stable `dispatch` from `AppDispatchContext`, deps are `[roomId, dispatch]`, and the `APPEND_MESSAGE` reducer case deduplicates by `_id`.

## Failure #03 — Hallucinated WebMCP API
- **AI code:** `parameters: {...}`, a top-level `readOnlyHint`, `import { client } from '@webmcp/runtime'`, `requestUserInteraction({ reason })`, and only `navigator.modelContext`.
- **Reality (WebMCP spec):** tools use `inputSchema` (JSON Schema) and `annotations.readOnlyHint`; `client` is the second argument of `execute`; `requestUserInteraction(callback)` takes a callback; the current spec exposes the API on `document.modelContext`. The browser does not validate input against the schema.
- **Fix:** `client/src/lib/modelContext.js` (feature-detects both locations, unregisters via AbortSignal + `unregisterTool`), with input validated manually inside `execute`.

## Failure #04 — PATCH endorse returns 500 for a malformed id
- **AI code (Ex 1.2):** calls `findByIdAndUpdate(req.params.id, ...)` directly.
- **Impact:** `/api/v2/reels/abc/endorse` → `CastError` → HTTP 500 (it should be a client error).
- **Detection:** called the endpoint with curl and inspected the server log.
- **Fix:** check `mongoose.isValidObjectId()` and return 400 before querying.