# TASK_DECOMPOSITION.md — HW2_W6

Goal (Lab 6 HW2): a custom MCP server with three web-dev tools — `scan_env_secrets`,
`audit_wcag_route`, `propose_a11y_patch` — consumed by an AI SDK `ToolLoopAgent` that is bounded by
`stopWhen: isStepCount(15)` and requires human approval for the mutating tool.

| # | Task | Output | Verified by | Commit |
| --- | --- | --- | --- | --- |
| T1 | Agent contract & rules | `AGENTS.md`, `project-rules.md`, `TASK_DECOMPOSITION.md`, `.gitignore` | review | 1 |
| T2 | Package scaffold | `package.json`, tsconfig, ESLint (bans v1 SDK & stdout), Vitest, `.env.example` | `npm ci` | 2 |
| T3 | Safety core | stderr logger, `Workspace` path guard, `ok/fail` results, Zod config | `tests/lib.test.ts` | 3 |
| T4 | Secret scanner | regex rules, masking, file walker, AST credentials, `.env` hygiene | typecheck | 4 |
| T5 | A11y engine | aria-tree + DOM rules, JSX auto-fixer, Playwright route audit + SSRF guard | typecheck | 5 |
| T6 | MCP tools + stdio server | 3 `registerTool` tools (annotations, outputSchema), `serveStdio` entry | build + smoke | 6 |
| T7 | Demo + inspector | planted-bug demo project, 127.0.0.1 static server, v2-client inspector | `npm run inspect` | 7 |
| T8 | Engine tests | scanner + a11y (real Chromium) tests | `tests/scanner.test.ts`, `tests/a11y.test.ts` | 8 |
| T9 | Protocol tests | listTools/callTool, `isError`, dry-run/apply/idempotent, stdout purity | `tests/mcpServer.test.ts` | 9 |
| T10 | QA agent core | `ToolLoopAgent` + `toolApproval` + approval session + model resolver + MCP client | typecheck | 10 |
| T11 | Agent CLI | y/N approval prompt, deny when no TTY | manual run | 11 |
| T12 | Agent tests | mock model: approve writes, deny/crash keeps file, 15-step cap | `tests/agent.test.ts`, `tests/model.test.ts` | 12 |
| T13 | Docs & audit | `README.md`, `AI_FAILURE_AUDIT.md` | review | 13 |

Sequencing rule: each commit leaves `npm run typecheck` green; each test commit leaves `npm test` green.