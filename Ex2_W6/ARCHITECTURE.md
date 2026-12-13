# ARCHITECTURE — Exercise 2: MCP server v2 + bounded QA agent

## Lab 5 → Lab 6
Lab 5 (WebMCP): the web app exposed tools TO a browser agent.
Lab 6 (this exercise): we build an MCP server FOR developers and an agent that uses it.

## Components
```
npm run agent ──▶ ToolLoopAgent (Gemini, stopWhen isStepCount(15), toolApproval)
                    │  @ai-sdk/mcp clients (stdio)
                    ├──▶ mcp-audit-server (ours, v2 SDK)
                    │      check_env_leaks      readOnlyHint   autonomous
                    │      audit_wcag_buttons   readOnlyHint   autonomous
                    │      apply_a11y_patch     destructive    needs "y" from the developer
                    ├──▶ @playwright/mcp       allow-list: navigate, snapshot, console, network
                    └──▶ chrome-devtools-mcp   allow-list: navigate, performance trace, console, network
```

## Transport rules (Exercise 2.1)
| Rule | Implementation | Proof |
|---|---|---|
| stdout = JSON-RPC only | `log()` writes to stderr; `serveStdio(factory)` | tests/transports.test.ts (stdio) |
| HTTP bound to loopback | `listen(port, '127.0.0.1')` | URL assertion in transports test |
| Foreign Origin / Host → 403 | `localhostOriginValidation`, `localhostHostValidation` | transports test (403 cases) |
| Recoverable errors → `isError: true` | `toolError()` in createServer.ts | server.test.ts (path traversal) |
| Deterministic schemas | Zod `inputSchema` + `outputSchema` + `structuredContent` | server.test.ts |

## Agent safety (Exercise 2.2)
| Risk | Guardrail |
|---|---|
| Runaway loop / token spend | `stopWhen: isStepCount(15)`, max 3 approval rounds |
| Silent file writes | `toolApproval: { apply_a11y_patch: 'user-approval' }` + readline prompt |
| Over-powered browser tools | allow-lists drop `browser_click`, `browser_run_code_unsafe`, `upload_file`, … |
| Path traversal by the model | `resolveInside()` + symlink check |
| Secret exfiltration to the LLM | findings are masked (`R2_S****…`) |
| API key leaking to child servers | `childEnv()` forwards only PATH/HOME/TMPDIR |

## Deviations from the slide contract
- Example model `anthropic/claude-3-5-sonnet-20241022` replaced by Gemini (`@ai-sdk/google`, free tier).
- The slide's `server.connect(new StdioServerTransport())` still works; we use `serveStdio(factory)`,
  the v2 entry point that also negotiates the protocol era.
- Third-party MCP servers (Playwright, DevTools) need `protocolVersionDiscovery: false`.