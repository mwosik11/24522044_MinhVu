# AI_FAILURE_AUDIT.md — Exercise 2

Real failures encountered while building Exercise 2 (MCP server v2 + bounded QA agent)
with an AI assistant (Claude). Prompts were written in Vietnamese; they are quoted here
in English translation. Each entry follows the mandatory 4-part post-mortem.

| # | Area | Detected by | Fixed in |
|---|---|---|---|
| 01 | MCP client handshake with third-party servers | `Connection closed` when listing tools | `3ab328b` |
| 02 | Test typing of a mocked tool | `tsc --noEmit` (TS2493) | `906d352` |
| 03 | Retired default Gemini model | `npm run agent` → HTTP 404 | `c6b5ac1` |
| 04 | Tool output hid the evidence → hallucinated patch target | Human approval prompt (`n`) | `cd2e826` |

---

## #01 — Third-party MCP servers closed the connection on the v2 handshake
- **Date:** 2026-12-13
- **(1) Prompt issued:** "Continue with Exercise 2" (Exercise 2.2: connect Playwright MCP and
  Chrome DevTools MCP to the agent)
- **(2) Faulty AI output:**
  ```ts
  createMCPClient({
    transport: new StdioMCPTransport({ command: 'npx', args: ['-y', '@playwright/mcp@0.0.87', '--headless'] }),
  })
  ```
  → `MCPClientError: Connection closed` for both Playwright MCP and Chrome DevTools MCP.
- **(3) Architectural root cause:** `@ai-sdk/mcp` opens with the 2026-07-28 `server/discover`
  request by default. Servers built on the 2025 SDK expect `initialize` as the very first
  message and exit on anything else. The AI assumed every MCP server already spoke the new
  protocol era.
- **(4) Verified manual fix:** `protocolVersionDiscovery: false` for third-party servers only
  (our own v2 server keeps discovery), plus allow-lists so only observe/navigate tools reach
  the model. Commit `3ab328b` · evidence: tool listing succeeded (25 Playwright tools,
  38 DevTools tools) · test `pickTools › drops every browser tool that is not allow-listed`.

## #02 — Spy assertion on a zero-argument mock failed strict type-checking
- **Date:** 2026-12-13
- **(1) Prompt issued:** Task T-09 — "test that the patch runs exactly once after approval"
- **(2) Faulty AI output:**
  ```ts
  const patch = vi.fn(async () => ({ patched: true }))
  expect(patch.mock.calls[0]?.[0]).toEqual(PATCH_INPUT)
  ```
  → `TS2493: Tuple type '[]' of length '0' has no element at index '0'.`
- **(3) Architectural root cause:** `vi.fn` infers its call signature from the implementation.
  A zero-parameter implementation types `mock.calls` as `[][]`, so reading argument 0 is a
  compile error under `strict` + `noUncheckedIndexedAccess`. The assertion also ignored that
  the AI SDK passes a second `options` argument to `execute`.
- **(4) Verified manual fix:**
  `expect(patch).toHaveBeenCalledWith(PATCH_INPUT, expect.anything())`.
  Commit `906d352` · evidence: `npm run typecheck` clean · test
  `QA ToolLoopAgent — human-in-the-loop › executes the patch exactly once after approval`.

## #03 — Default Gemini model was retired for new API keys
- **Date:** 2026-12-13
- **(1) Prompt issued:** "Guide me to get the Gemini key" → `npm run agent`
- **(2) Faulty AI output:** `GEMINI_MODEL: z.string().default('gemini-2.5-flash')`
  ```
  404 NOT_FOUND: This model models/gemini-2.5-flash is no longer available to new users.
  Please update your code to use models/gemini-3.5-flash-lite ...
  ```
  The CLI then dumped a 100-line stack trace including the full request body
  (system prompt and every tool schema).
- **(3) Architectural root cause:** The AI chose the model id from its training data and from
  the SDK's type list, which still contains retired ids. Model availability depends on the
  account's age and tier, so only a live call proves that a model id works. Unhandled
  provider errors also leaked internal request details to the terminal.
- **(4) Verified manual fix:** default changed to `gemini-3.5-flash-lite` (the id suggested by
  the API error), still overridable through `GEMINI_MODEL` in `.env`; `APICallError` is
  caught and printed as one line (`✘ Gemini API error 404: …`). Commit `c6b5ac1` ·
  evidence: `npm run agent` reaches the tool calls and the approval prompt.

## #04 — Agent tried to patch a file that does not exist, because the tool hid the evidence
- **Date:** 2026-12-13
- **(1) Prompt issued:** `npm run agent` → "Audit the folder "." of the workspace."
- **(2) Faulty AI output:** after calling `check_env_leaks` and `audit_wcag_buttons`,
  gemini-3.5-flash-lite requested
  ```json
  { "tool": "apply_a11y_patch", "file": "src/components/Modal.tsx", "line": 14 }
  ```
  `demo-target/` contains no `Modal.tsx`; the real findings were `PostActions.tsx:4` and
  `StoryChip.tsx:2`. Its final report only repeated
  "4 accessibility issue(s) across 2 component file(s)".
- **(3) Architectural root cause:** The AI-written MCP tools put only a one-line summary in
  `content` and the file/line details in `structuredContent`. `@ai-sdk/mcp`
  (`mcpToModelOutput`) forwards ONLY `content` to the model, so Gemini never saw a single
  file name and guessed one. The first diagnosis ("pure hallucination, no code change
  needed") was itself wrong — the hallucination was induced by our own tool output.
  The system-prompt rule "Never invent findings" did not prevent it: instructions are a
  suggestion, enforcement must live outside the model.
- **(4) Verified manual fix:** `jsonResult()` returns each report as JSON inside the text
  block as well as in `structuredContent` (MCP spec recommendation for compatibility).
  Commit `cd2e826` · tests
  `mcp-audit-server › repeats the findings as JSON in the text block` and
  `what the model actually sees › receives the real file and line of each finding` — both
  fail without the fix and pass with it (43/43).
  Before the fix, two independent guards prevented damage: the approval gate
  (`toolApproval: { apply_a11y_patch: 'user-approval' }`, answered `n`) and `resolveInside()`
  (would return `isError: "Path not found"`). After the fix, `npm run agent` proposed
  `src/components/PostActions.tsx:4` and `src/components/StoryChip.tsx:2`; both were
  approved and both files now contain `<button type="button" …>`.
