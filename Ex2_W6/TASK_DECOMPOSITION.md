# TASK_DECOMPOSITION — Exercise 2 (2.1 + 2.2)

| Task | Description | Commit |
|---|---|---|
| T-01 | Scaffold (ignore rules first), TS 6 strict, ESLint, Vitest | 1 |
| T-02 | Governance docs | 2 |
| T-03 | stderr logger + path-safe workspace helpers | 3 |
| T-04 | Masked secret / .env scanner | 4 |
| T-05 | TSX AST WCAG button auditor | 5 |
| T-06 | Clickable-to-button patch transform | 6 |
| T-07 | MCP server v2: 3 tools, schemas, annotations, isError | 7 |
| T-08 | stdio + Streamable HTTP with localhost guards | 8 |
| T-09 | ToolLoopAgent: isStepCount(15) + toolApproval | 9 |
| T-10 | MCP toolsets (audit, Playwright, DevTools) + e2e test | 10 |
| T-11 | Gemini CLI + demo seeding | 11 |
| T-12 | Architecture notes + AI failure audit | 12 |

## Run
cp .env.example .env   # add GOOGLE_GENERATIVE_AI_API_KEY
npm run seed:demo
npm run agent

## Quality gates
npm run typecheck && npm run lint && npm test && npm run build