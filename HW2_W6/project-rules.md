# project-rules.md — HW2_W6

## Stack (pinned majors)
| Concern | Choice |
| --- | --- |
| Runtime | Node.js ≥ 22, ESM (`"type": "module"`), TypeScript ~6.0 strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| MCP | `@modelcontextprotocol/server` 2.x (spec 2026-07-28), stdio via `serveStdio`; client `@modelcontextprotocol/client` 2.x for tests/inspector |
| Schemas | Zod 4 (`z.object`, `z.url()`) for tool input **and** output |
| Agent | `ai` 7 `ToolLoopAgent`, `isStepCount`, `toolApproval`; tools from `@ai-sdk/mcp` `createMCPClient` + `StdioMCPTransport` |
| Browser | Playwright 1.66, `locator.ariaSnapshot()` |
| Parsing | TypeScript compiler API (secrets AST, JSX fixer), `diff` for unified patches, `ignore` for `.gitignore` |
| Tests / lint | Vitest 5, ESLint 10 flat config + typescript-eslint |

## Forbidden
- `console.log`, `process.stdout.write` anywhere in the server (`src/`, except `src/agent/cli.ts`).
- `@modelcontextprotocol/sdk` (v1), `server.tool()`, raw JSON Schema objects instead of Zod.
- `page.accessibility.snapshot()` (removed from Playwright) and passing compiled TS functions to `page.evaluate`.
- Opening URLs outside `AUDIT_ALLOWED_HOSTS`; reading/writing outside `MCP_WORKSPACE_ROOT`; following symlinks out of it.
- Returning unmasked secrets, or embedding real-looking secrets as single literals in source (demo secrets are built from fragments).
- `needsApproval` on tools (deprecated) — approval policy lives in `toolApproval` on the agent.
- `any`, non-null `!` on external data, `as never` casts to silence the SDK.

## Required
- Tool = `registerTool` + Zod `inputSchema` + `outputSchema` + `annotations` + `structuredContent`.
- Handlers wrap work in `try/catch` and return `fail()` with `isError: true` for expected failures.
- Mutating tool refuses files with syntax errors and verifies the patched file still parses before writing.
- `propose_a11y_patch` supports `dryRun` and is idempotent.
- Every new rule/tool comes with a Vitest test; protocol behaviour is tested through the real stdio client.
- Conventional Commits (`feat(scope): …`, `test: …`, `docs: …`).