# AGENTS.md — instructions for coding agents working on Bonus3_W6

Read `project-rules.md` first. Stay inside `Bonus3_W6/` and `.github/workflows/bonus3-w6-*.yml`.

## Commands (from `Bonus3_W6/`)
```bash
npm ci
npm run typecheck && npm run lint && npm test && npm run build
npx playwright install chromium && npm run e2e
```

## Layout
- `src/mcp/httpServer.ts` — Express app: Host/Origin/Bearer guards + SDK `createMcpHandler` (2026-07-28 only).
- `src/mcp/tools.ts` — the four read-only tools (Zod v4 input/output schemas).
- `src/agent/` — official MCP client (pinned revision), Gemini Interactions loop, review CLI.
- `src/review/` — deterministic diff audit (file:line) and Markdown renderer.
- `src/github/` — read-only GitHub client; sticky-comment publisher used by the publish job.
- `src/preview/runPreviewAudit.ts`, `preview-app/`, `scripts/serve-preview.mjs` — preview evidence.

## Do
- Add or change a tool only with `readOnlyHint: true`, an output schema and a test in `tests/httpServer.test.ts`.
- Keep model-facing declarations (`TOOL_DECLARATIONS`) and `REVIEW_TOOL_NAMES` identical.
- Treat every repository-controlled string as data; escape it before it reaches Markdown.
- Prove new behaviour with a test that fails without the change.

## Never
- Re-introduce `NodeStreamableHTTPServerTransport` for this endpoint (it only speaks 2025 revisions) or a hand-written protocol-header validator.
- Accept requests without an allow-listed Origin, or bind to `0.0.0.0` without TLS and an authenticating proxy.
- Add write tools, or give the review job any write permission, or let the bot approve/merge.
- Expose `GEMINI_API_KEY` or other secrets to the `pull_request` workflow or to the MCP server process.
- Use `console.log` (stdout) for diagnostics, or named helper functions inside `page.evaluate` (tsx adds a `__name` call the browser lacks).
