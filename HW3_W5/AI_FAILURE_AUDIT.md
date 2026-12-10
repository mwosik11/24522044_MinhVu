# AI_FAILURE_AUDIT.md — HW3 Multi-Room Real-Time Chat

> Each entry: prompt → AI-generated code → root cause → detection method → verified fix.
> The entries below are REAL defects caught while building and testing AI-generated code. Add the ones you hit yourself.

## Failure #01 — Course contract mixes event names and pins the wrong dependency list
- **Prompt:** "Write useRealtimeRoom following the slides."
- **AI code:** Exercise 2.1 binds `'chat-message'` with deps `[roomId]` and an `onMessage` callback; slide 26 binds `'new-message'` with deps `[roomId, dispatch]`; slide 16's legacy version puts `messages` in the deps.
- **Root cause:** Three slide versions disagree. `[roomId]` + a fresh `onMessage` closure → either a stale handler or (if added to deps) a reconnect per render; `[..., messages]` reconnects on every incoming message.
- **Detection:** Mock pusher-js counting `new Pusher()` calls in Playwright. Reproduced on purpose with `messages` in the deps: 20 messages (each followed by its Pusher echo) created **40** extra sockets — one teardown/reconnect per state change.
- **Fix:** Single event name `new-message` on server and client; deps `[roomId, dispatch]`; handler dispatches `MESSAGE_RECEIVED`. Verified: 20 sent + 20 echoes + 5 incoming → 0 new sockets, 1 active.

## Failure #02 — Own messages appeared twice
- **Prompt:** "After POST succeeds, append the returned message; also append messages from Pusher."
- **AI code:** `case 'APPEND_MESSAGE': return { ...state, messages: [...state.messages, action.payload] }`
- **Root cause:** The sender receives its own message twice: from the POST response and from the Change Stream echo via Pusher.
- **Detection:** Reproduced with the naive append: 20 sends + 20 echoes produced **40** bubbles in the Playwright run (expected 20).
- **Fix:** `mergeMessages()` de-duplicates by `_id` and returns the same array when nothing is new (no re-render). Verified 25 bubbles for 20 + 20 echoes + 5 incoming.

## Failure #03 — Loading placeholders shifted the layout (CLS 0.037)
- **Prompt:** "Show 'Checking sign-in…' while Firebase restores the session."
- **AI code:** a short text in the header and a one-line "Loading…" `<main>` replaced by the full welcome panel.
- **Root cause:** The welcome panel grew from 24px to 144px tall once Firebase answered; the button was wider than the text.
- **Detection:** Lighthouse CLS 0.037 → `PerformanceObserver('layout-shift')` sources showed `main.gate` height 24 → 144.
- **Fix:** LOADING and SIGNED_OUT share the same welcome panel; a same-size disabled "Checking…" button; header never wraps. CLS 0.002.

## Failure #04 — "Load older messages" threw the reader to the top
- **Prompt:** "Prepend older messages when the button is clicked."
- **AI code:** prepend in the reducer, no scroll handling.
- **Root cause:** Prepending content keeps `scrollTop`, so the viewport jumps to the newly inserted oldest messages.
- **Detection:** Playwright screenshot after "Load older" showed message #0 at the top instead of the message the user was reading.
- **Fix:** Measure `scrollHeight` before loading and add the delta in a `useLayoutEffect` keyed on the first message id (no visible jump).

