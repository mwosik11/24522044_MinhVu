# AGENTS.md — Lab 6 / Exercise 2

## Scope
Exercise 2.1 (custom MCP server, v2 SDK, spec 2026-07-28) and
Exercise 2.2 (bounded ToolLoopAgent + Playwright MCP + Chrome DevTools MCP).

## Approved stack
- Node.js >= 20.6, TypeScript strict (6.0), ESM, Zod v4
- `@modelcontextprotocol/server` v2 (`registerTool`, `serveStdio`, `createMcpHandler`)
- `@modelcontextprotocol/node` localhost Host/Origin guards
- AI SDK `ai` v7 `ToolLoopAgent`, `@ai-sdk/mcp`, `@ai-sdk/google` (Gemini)

## Commands
- `npm run mcp:stdio` / `npm run mcp:http` — start the audit server
- `npm run seed:demo` — create demo-target/ with planted defects
- `npm run agent -- [--dir src] [--url http://localhost:5173] [--perf]`
- `npm run typecheck` / `npm run lint` / `npm test` / `npm run build`

## Protocol rules
- stdio: stdout carries JSON-RPC only; all logs go through `log()` (stderr)
- HTTP: bind 127.0.0.1, reject foreign Host/Origin with 403, endpoint POST /mcp only
- Expected tool failures return `{ isError: true }`, never throw out of the handler
- Every path argument goes through `resolveInside()` (no traversal, no symlink escape)

## Agent safety rules
- `stopWhen: isStepCount(15)` on every agent
- Mutating tools (`apply_a11y_patch`) require `toolApproval: 'user-approval'`
- Browser MCP tools are allow-listed (observe/navigate only)
- Child MCP servers receive a minimal environment (no API keys)

## Forbidden patterns
- v1 `@modelcontextprotocol/sdk`, `server.tool(...)`, `SSEServerTransport`
- `console.log` anywhere in server code
- `maxSteps` without `stopWhen`; mutating tools without approval
- Echoing secret values back to the model (always mask)
- Committing `.env` or the generated `demo-target/`

## Commit convention
Conventional Commits: `type(scope): summary`