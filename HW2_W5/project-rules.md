# project-rules.md — Lab 5 · HW2 Agentic WebMCP Evidence Copilot (UIT S3T)

> Any AI assistant MUST read this file before proposing code changes.

## Stack
- Client: React 19 + Vite, JavaScript ES2024, plain CSS, Zod 4.
- Server: Node >= 20.6, Express 5, Mongoose 8, Zod 4, express-rate-limit, ES Modules.

## WebMCP (agent interface)
1. Tools are registered on `document.modelContext` (current spec, Chrome 150+) with a fallback to `navigator.modelContext` (early-preview builds). Feature-detect first; no WebMCP → human interface only, no errors.
2. Register inside `useEffect`; unregister on unmount by aborting the `AbortSignal` passed to `registerTool()`. Call `unregisterTool?.(name)` as well for legacy builds.
3. Effect dependencies are `[dispatch]` only → tools are registered once, never on every state change.
4. Read-only tools: `annotations.readOnlyHint = true`. Mutating tools: `readOnlyHint: false`, `consequentialHint: true`.
5. Every mutating tool MUST `await requestUserInteraction(...)` (on-page consent dialog) BEFORE any network write. Declined or aborted → throw, write nothing.
6. Zod is the single source of truth: it generates `inputSchema` AND validates input inside `execute()` (browsers do not validate arguments).
7. Untrusted text (agent input, chat quotes) is sanitized and scanned for prompt-injection markers on BOTH client and server; flags are shown to the human, never auto-approved.
8. Tool output is data, never instructions. Outputs containing external content set `untrustedContentHint: true`.

## State & React
9. Pure `useReducer` + split `AppStateContext` / `AppDispatchContext`. `App` reads no state.
10. Derived values (loading flags, live injection flags) are computed during render — never synced with `useEffect`.
11. Every fetch uses `AbortController`; stable `_id` keys only.
12. Untrusted content is rendered as text — `dangerouslySetInnerHTML` is forbidden.

## Backend
13. Strict Zod schemas (`.strict()` → unknown keys rejected) and `ZodError` → HTTP 422.
14. Rate limits: reads 100 req/min, writes 10 req/min (published in `llms.txt`).
15. Query parameters are whitelisted. No Mongoose callbacks, no legacy connect flags.
16. Secrets only via `process.env`; only `.env.example` is committed.

## Git
17. Conventional Commits; one commit = one task in `TASK_DECOMPOSITION.md`.