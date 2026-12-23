# Task decomposition — Bonus Homework 3 (slide 38)

"Advanced A3: Streamable HTTP MCP PR Reviewer (2026-07-28) — deploy a stateless MCP HTTP server that audits GitHub Pull Requests automatically."

## Container 1 — 4-step remote MCP architecture

| # | Slide requirement | Implementation | Proof |
|---|---|---|---|
| 1 | Stateless endpoint: secure `POST /mcp`, strict Origin validation (403 on mismatch), verify `MCP-Protocol-Version`, parse `Mcp-Method` | `src/mcp/httpServer.ts`: Host → Origin → Bearer guards, then `createMcpHandler(factory, { legacy: 'reject' })` + `toNodeHandler`; fresh server per request | `tests/httpServer.test.ts` (403/401/-32020/-32022/405) |
| 2 | Preview environment: preview container in Actions; Playwright headless run; accessibility snapshot; Chrome DevTools LCP/INP traces | `preview-app/Dockerfile`, checks workflow (`docker run`), `src/preview/runPreviewAudit.ts` (`ariaSnapshot`, PerformanceObserver LCP/CLS, INP from a real click, `browser.startTracing`) | `tests/e2e/preview-audit.spec.ts` |
| 3 | Gemini via `@google/genai` Interactions API, snake_case tool declarations, Streamable HTTP transport exclusively | `src/agent/geminiReview.ts` (`ai.interactions.create`, `store:false`), `src/agent/mcpClient.ts` (official client, `StreamableHTTPClientTransport`, pinned `2026-07-28`) | `tests/geminiReview.test.ts`, `tests/mcpClient.test.ts` |
| 4 | Markdown review table on the PR, highlight regressions, mandatory human sign-off | `src/review/renderMarkdown.ts` (findings `File:Line`, checks, Web Vitals vs thresholds, sign-off checklist), `src/github/postReviewComment.ts` (sticky comment), branch protection in README | `tests/renderMarkdown.test.ts`, `tests/postReviewComment.test.ts` |

## Container 2 — zero-trust CI guardrails

| Guardrail | Implementation | Proof |
|---|---|---|
| 01 Secret isolation (forks) | PR code runs only in "PR Checks" (no secrets, `contents: read`, `persist-credentials: false`); `GEMINI_API_KEY` only in the trusted `workflow_run` job, only in the review step env (not the MCP server's); PR code never checked out there; artifact parsed as data (Zod, size cap, path/symlink checks); MCP bearer is a random per-run token, not the GitHub token | workflows, `tests/previewTool.test.ts` |
| 02 Origin defence | Missing or non-allow-listed Origin → 403 before auth; Host allow-list against DNS rebinding; loopback bind | `tests/originPolicy.test.ts`, `tests/hostPolicy.test.ts`, `tests/httpServer.test.ts` |
| 03 Read-only agent bounds | 4 tools, all `readOnlyHint`; GitHub client issues only GET; agent allow-list; PR identity server-owned; review job has only read scopes; the separate publish job has only `pull-requests: write` and can only create/edit one comment | `tests/httpServer.test.ts`, `tests/githubClient.test.ts`, `tests/geminiReview.test.ts`, `tests/postReviewComment.test.ts` |
| Branch protection / no autonomous merge | Required approval + required status check on `main` (README §GitHub setup); report ends with a human sign-off checklist | `tests/renderMarkdown.test.ts` |
