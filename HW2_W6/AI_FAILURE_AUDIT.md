# AI_FAILURE_AUDIT.md — HW2_W6

Real defects that AI-generated code (or the AI-written lab contract) introduced while building this
homework, each caught by type checking, a test or a real run before it was committed.
Format per entry: **(1) prompt → (2) faulty output → (3) root cause → (4) verified fix**.

> Before submitting, fill in the commit hash of each fix (`git log --oneline`) and append any
> further AI mistakes you catch yourself.

---

## F-01 · `page.evaluate(tsFunction)` crashes with `__name is not defined`
1. **Prompt:** "Collect lang, title, small touch targets and clickable non-interactive elements in the page."
2. **Faulty output:** a typed helper `function collectDomFacts(): DomFacts { … }` passed as
   `await page.evaluate(collectDomFacts)`.
3. **Root cause:** the code runs through `tsx`/esbuild with `keepNames`, which wraps nested functions
   in a `__name(fn, "name")` helper. Playwright serialises the function *source* into the browser,
   where `__name` does not exist → `ReferenceError: __name is not defined` on every audit.
   The model assumed the function text sent to the browser equals the text it wrote.
4. **Fix:** the in-page code is a plain JavaScript string `DOM_FACTS_SCRIPT` evaluated as an expression
   (`src/a11y/auditRoute.ts`). Regression: `tests/a11y.test.ts › auditRoute in a real browser`.
   Fix commit: `________` (commit 5)

## F-02 · Target-size rule flagged every default form control (false positives)
1. **Prompt:** "Add WCAG 2.2 target size: report interactive elements smaller than 24×24 px."
2. **Faulty output:** `if (rect.width < 24 || rect.height < 24) report(el)` — the accessible
   `fixed.html` reported its 21 px tall `<input>` and checkbox as serious violations.
3. **Root cause:** WCAG 2.2 SC 2.5.8 (AA) has a **spacing exception**: an undersized target passes if a
   24 px diameter circle centred on it does not intersect another target (or another target's circle).
   The model implemented the AAA-style minimum without the exception.
4. **Fix:** spacing check (`circleHitsRect`, radius 12, centre distance < 24) inside `DOM_FACTS_SCRIPT`;
   demo page now plants two adjacent 16×16 links so the rule still has a true positive.
   Regression: `fixed.html` reports **0** violations; `index.html` reports `target-size`.
   Fix commit: `________` (commit 5)

## F-03 · Lab contract uses a removed Playwright API: `page.accessibility.snapshot()`
1. **Prompt (lab slide 31, HW5 contract):** "`audit_wcag_route` … uses `page.accessibility.snapshot()`."
2. **Faulty output:** generated code calling `page.accessibility.snapshot({ interestingOnly: true })`.
3. **Root cause:** the `page.accessibility` namespace was deprecated and then removed from Playwright;
   in 1.66 the property does not exist (`tsc`: *Property 'accessibility' does not exist on type 'Page'*).
4. **Fix:** `page.locator('body').ariaSnapshot()` (YAML accessibility tree) parsed by
   `parseAriaSnapshot()` → rules in `violationsFromAriaTree()`. Tests: `tests/a11y.test.ts › aria snapshot rules`.
   Fix commit: `________` (commit 5)

## F-04 · MCP SDK v1 API in examples (`server.tool`, `@modelcontextprotocol/sdk`)
1. **Prompt:** "Create an MCP server with three tools."
2. **Faulty output:** `import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'` and
   `server.tool('scan_env_secrets', { dir: z.string() }, handler)`.
3. **Root cause:** training data dominated by SDK v1. SDK v2 (spec 2026-07-28) ships split packages
   `@modelcontextprotocol/server` / `client`; `server.tool()` is gone; tools are declared with
   `registerTool(name, { inputSchema: z.object(…), outputSchema, annotations }, handler)` and stdio is
   started with `serveStdio()`.
4. **Fix:** v2 packages + ESLint `no-restricted-imports` banning `@modelcontextprotocol/sdk`.
   Verified through the real v2 client: `tests/mcpServer.test.ts`.
   Fix commit: `________` (commit 2 lint rule, commit 6 server)

## F-05 · Outdated model id and deprecated per-tool `needsApproval`
1. **Prompt (lab slide 27):** "`model: 'anthropic/claude-3-5-sonnet-20241022'` … tool `needsApproval: true`."
2. **Faulty output:** the agent hard-coded a retired model id and put `needsApproval` on the MCP tools.
3. **Root cause:** stale training data. In AI SDK 7 approval policy is set once on the agent via
   `toolApproval: { tool_name: 'user-approval' }` (tool-level `needsApproval` is deprecated), and
   MCP tools come from `@ai-sdk/mcp` so the client cannot edit their definitions anyway.
4. **Fix:** `QA_TOOL_APPROVAL` in `src/agent/qaAgent.ts`, model chosen from `QA_AGENT_MODEL`
   (`anthropic:claude-sonnet-5-5` default). Tests: `tests/agent.test.ts` (approve / deny / crash).
   Fix commit: `________` (commit 10)

## F-06 · Trusting MCP annotations to decide what needs approval
1. **Prompt:** "Require approval for any tool that is not read-only."
2. **Faulty output:** `toolApproval` derived from `tool.annotations.readOnlyHint` returned by the server.
3. **Root cause:** the MCP spec says annotations are *hints* from a possibly untrusted server; a
   malicious or buggy server could mark a writer as read-only and skip the human.
4. **Fix:** the policy is pinned by tool name on the client side (`QA_TOOL_APPROVAL`) and asserted in
   `tests/agent.test.ts › pins the approval policy`.
   Fix commit: `________` (commit 10)

## F-07 · CLI crashed with a stack trace when no API key was set
1. **Prompt:** "CLI: connect to the MCP server, build the agent, run it."
2. **Faulty output:** server spawned first, then `resolveModel()` threw → unhandled rejection stack trace.
3. **Root cause:** fail-fast validation was placed after side effects.
4. **Fix:** resolve the model before spawning the server and print `✖ ANTHROPIC_API_KEY is not set`
   with exit code 1. Verified by running `npm run agent` without a key.
   Fix commit: `________` (commit 11)