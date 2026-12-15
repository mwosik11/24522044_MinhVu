# AGENTS.md — HW2_W6 Custom MCP Server + Web-dev QA Agent

Repository-level contract for coding agents (AAIF AGENTS.md format). It applies to this folder only;
other folders of `Practical_Web` have their own rules.

## Project layout
| Path | What it is |
| --- | --- |
| `mcp-dev-agent/src/server.ts` | MCP v2 server entry, **stdio** transport |
| `mcp-dev-agent/src/tools/` | The 3 tools: `scan_env_secrets`, `audit_wcag_route`, `propose_a11y_patch` |
| `mcp-dev-agent/src/scanner/` | Secret scanner (TypeScript AST + provider regexes + `.env` hygiene) |
| `mcp-dev-agent/src/a11y/` | WCAG 2.2 rules: Playwright `ariaSnapshot()` + DOM facts, JSX auto-fixer |
| `mcp-dev-agent/src/agent/` | `ToolLoopAgent` (AI SDK 7) connected to the server through `@ai-sdk/mcp` |
| `mcp-dev-agent/scripts/` | Demo workspace generator, local static server, tool inspector |
| `mcp-dev-agent/tests/` | Vitest: unit, real-browser audit, MCP stdio protocol, agent with mock model |
| `project-rules.md` | Stack, forbidden patterns, required patterns |
| `TASK_DECOMPOSITION.md` | Work breakdown mapped to commits |
| `AI_FAILURE_AUDIT.md` | Audited AI mistakes and their fixes |

## Setup
```bash
cd mcp-dev-agent
npm ci
npm run browsers            # Playwright Chromium (or set CHROMIUM_EXECUTABLE_PATH)
cp .env.example .env        # only needed for `npm run agent`
```
Node.js ≥ 22.

## Commands (run inside `mcp-dev-agent/`)
| Purpose | Command |
| --- | --- |
| Type check | `npm run typecheck` |
| Lint (0 warnings) | `npm run lint` |
| Tests | `npm test` |
| Build | `npm run build` |
| Start MCP server (stdio) | `npm run server` |
| List tools like a host does | `npm run inspect -- .demo-workspace` |
| QA agent (needs API key) | `npm run agent -- --workspace .demo-workspace --url http://127.0.0.1:4173/ --fix src/EvidenceCard.tsx` |

**Definition of done:** typecheck, lint and tests all green; one logical change per commit.

## Hard rules for agents working here
1. **stdout is the JSON-RPC channel.** Never `console.log` / `process.stdout.write` in `src/` (except
   `src/agent/cli.ts`, which is not the server). Use `createLogger()` → stderr. ESLint enforces it.
2. **MCP SDK v2 only:** import from `@modelcontextprotocol/server` / `@modelcontextprotocol/client`.
   `@modelcontextprotocol/sdk` (v1) and `server.tool(...)` are banned. Register with
   `registerTool(name, { inputSchema: z.object(...), outputSchema, annotations }, handler)`.
3. **Every path goes through `Workspace.resolve()`**; every URL through `assertAllowedUrl()`.
   Tool input is model output, and model output can be prompt-injected.
4. Expected failures return `fail(message)` (`isError: true`), never throw out of a handler.
5. Read-only tools set `readOnlyHint: true`. Anything that writes sets `readOnlyHint: false,
   destructiveHint: true` **and** is listed as `user-approval` in `QA_TOOL_APPROVAL`.
6. Secrets are always masked (`mask()`); tests assert no full secret leaves the scanner.
7. The agent loop is bounded: `stopWhen: isStepCount(15)`; do not raise it without review.
8. Code passed to `page.evaluate()` must be a plain JS string (see AI_FAILURE_AUDIT F-01).
9. Do not commit `.env`, `.demo-workspace/` or `dist/`.