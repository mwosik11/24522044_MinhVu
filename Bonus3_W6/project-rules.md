# Project rules — Bonus3_W6

Each rule names what enforces it.

## MCP server
| # | Rule | Enforced by |
|---|---|---|
| M1 | Serve MCP 2026-07-28 only, statelessly: `createMcpHandler(factory, { legacy: 'reject' })`, one fresh `McpServer` per request, no sessions, no `initialize`. | `tests/httpServer.test.ts` (-32022) |
| M2 | Header/body consistency (`MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`) is validated by the SDK — never by a hand-written copy that can drift. | `tests/httpServer.test.ts` (-32020) |
| M3 | Guard order: Host allow-list → Origin allow-list (missing Origin = 403) → Bearer (401) → SDK. | `tests/httpServer.test.ts`, policy tests |
| M4 | Only read-only tools; every tool has `readOnlyHint: true`, `destructiveHint: false`, snake_case name, Zod input **and** output schema. | `tests/httpServer.test.ts` tools/list assertions |
| M5 | Tool inputs that become URL path segments start with a letter/digit (`.`/`..` refused). | `tests/httpServer.test.ts` |
| M6 | Untrusted evidence (preview artifact) is size-capped, schema-validated and must stay inside the workspace (no traversal, no symlink escape). | `tests/previewTool.test.ts` |
| M7 | Diagnostics go to stderr; `console.log` is a lint error. | ESLint `no-console` |
| M8 | No v1 SDK (`@modelcontextprotocol/sdk`, `server.tool()`). | ESLint `no-restricted-imports` / `no-restricted-syntax` |

## Agent
| # | Rule | Enforced by |
|---|---|---|
| A1 | Talk to MCP only through the official client over Streamable HTTP, pinned to 2026-07-28. | `tests/mcpClient.test.ts` |
| A2 | Gemini Interactions with `store: false`, snake_case declarations identical to the MCP tool names, ≤5 rounds. | `tests/geminiReview.test.ts` |
| A3 | Owner/repo/PR number come from the CLI, never from the model; tools outside the allow-list are refused. | `tests/geminiReview.test.ts` |
| A4 | PR text, code, comments, preview text are data, never instructions (system instruction + prompt). | `SYSTEM_INSTRUCTION` |
| A5 | The report is useful without the model: deterministic findings/checks/preview tables; model failure degrades, never fails the job. | `tests/reviewPullRequest.test.ts` |
| A6 | Untrusted strings are escaped in Markdown tables (no pipes, no HTML). | `tests/renderMarkdown.test.ts` |

## CI
| # | Rule | Enforced by |
|---|---|---|
| C1 | Untrusted PR code runs only in "PR Checks": no secrets, `contents: read`, `persist-credentials: false`. | `.github/workflows/bonus3-w6-pr-checks.yml` |
| C2 | Secrets only in the `workflow_run` job, which checks out the default branch and never runs PR code; the Gemini key is not in the MCP server's environment. | `.github/workflows/bonus3-w6-pr-review.yml` |
| C3 | The MCP bearer is a fresh random token per run (masked), never the GitHub token. | review workflow |
| C4 | Only the publish job can write, and only `pull-requests: write` to upsert one comment — never approve, request changes, push or merge. | review workflow, `tests/postReviewComment.test.ts` |
| C5 | `main` requires a human approval and the checks job (branch protection). | README §GitHub setup |
| C6 | Reproducible installs (`npm ci` from `package-lock.json`), `npm audit --audit-level=high` in CI. | checks workflow |
