# HW2_W6 — Custom MCP Server + Web-dev QA Agent (Lab 6, HW2)

A Model Context Protocol **v2** server that gives an AI agent three web-dev QA tools, and an
AI SDK 7 `ToolLoopAgent` that uses them safely:

| Tool | Kind | What it does |
| --- | --- | --- |
| `scan_env_secrets` | read-only | Finds leaked credentials: provider key regexes (AWS, MongoDB URI with password, GitHub, Stripe, Slack, Anthropic/OpenAI, private keys, JWT…), hard-coded secrets via the **TypeScript AST**, and `.env` hygiene (committed / un-ignored `.env`, secrets in `.env.example`, secrets behind `VITE_`/`NEXT_PUBLIC_`). Values are always masked. |
| `audit_wcag_route` | read-only, open-world | Opens a **local** URL in headless Chromium (Playwright), reads the accessibility tree with `ariaSnapshot()` plus DOM facts, and reports WCAG 2.2 AA violations (names, alt, labels, headings, landmarks, lang, title, **2.5.8 target size**, keyboard access). SSRF-guarded by a host allowlist. |
| `propose_a11y_patch` | **mutating** | Fixes mechanical a11y bugs in one `.tsx/.jsx` file (clickable `div` → `button type="button"`, missing `type`, missing `alt`, positive `tabIndex`) and returns a unified diff; lists judgement calls (unnamed buttons, unlabeled inputs) for a human. Supports `dryRun`, idempotent, refuses files that don't parse. |

Agent safety: `stopWhen: isStepCount(15)` and `toolApproval: { propose_a11y_patch: 'user-approval' }`
— the agent may scan and audit on its own, but **no file is written until a developer types `y`**.
Without a terminal the answer is always "no".

```
┌──────────────┐  stdio JSON-RPC  ┌──────────────────────────┐
│ ToolLoopAgent│ ───────────────▶ │ MCP server (stdio)       │
│ (AI SDK 7)   │ ◀─────────────── │  scan_env_secrets   (RO) │──▶ workspace files
│ isStepCount  │                  │  audit_wcag_route   (RO) │──▶ Chromium → 127.0.0.1
│ toolApproval │── y/N ── human   │  propose_a11y_patch (RW) │──▶ .tsx/.jsx in workspace
└──────────────┘                  └──────────────────────────┘
     logs → stderr only; stdout carries only JSON-RPC frames
```

## Quick start
```bash
cd mcp-dev-agent
npm ci
npm run browsers                 # downloads Playwright Chromium (once)
npm run demo:setup               # creates .demo-workspace/ with planted bugs + fake secrets
npm run inspect -- .demo-workspace
```
`inspect` connects with the official MCP v2 client exactly like a host app and prints the three tools,
their annotations and a scan result (`8 finding(s) in 9 file(s): 0 critical, 7 high, 0 medium, 1 low.`).

### Audit a page
```bash
npm run demo:serve               # terminal 1: http://127.0.0.1:4173/  (broken)  /fixed.html (accessible)
```

### Run the agent (needs a model key)
```bash
cp .env.example .env             # fill ANTHROPIC_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY + QA_AGENT_MODEL=google:<id>)
npm run agent -- --workspace .demo-workspace --url http://127.0.0.1:4173/ --fix src/EvidenceCard.tsx
```
When the model wants to patch, the CLI stops:
```
────────── APPROVAL REQUIRED ──────────
Tool:   propose_a11y_patch
Input:  {"file":"src/EvidenceCard.tsx","dryRun":false}
Why:    propose_a11y_patch writes source files: a developer must review the diff target first
Allow this file change? [y/N]
```

### Use the server from an MCP host (Claude Desktop, VS Code, Cursor…)
Build once (`npm run build`), then add to the host's MCP config (absolute paths):
```json
{
  "mcpServers": {
    "hw2-mcp-dev-agent": {
      "command": "node",
      "args": ["/ABS/PATH/Practical_Web/HW2_W6/mcp-dev-agent/dist/server.js"],
      "env": {
        "MCP_WORKSPACE_ROOT": "/ABS/PATH/to/project-to-check",
        "AUDIT_ALLOWED_HOSTS": "localhost,127.0.0.1"
      }
    }
  }
}
```
VS Code uses the same shape under `"servers"` in `.vscode/mcp.json` with `"type": "stdio"`.

## Configuration (`.env.example`)
| Variable | Default | Meaning |
| --- | --- | --- |
| `MCP_WORKSPACE_ROOT` | `.` | The only folder tools may read/patch. Absolute paths, `..` and symlinks out are refused. |
| `AUDIT_ALLOWED_HOSTS` | `localhost,127.0.0.1,[::1]` | Hosts `audit_wcag_route` may open; all other requests (even sub-resources) are blocked. |
| `CHROMIUM_EXECUTABLE_PATH` | – | Use an existing Chrome instead of `npm run browsers`. |
| `QA_AGENT_MODEL` | `anthropic:claude-sonnet-5-5` | `anthropic:<id>` or `google:<id>`. |
| `ANTHROPIC_API_KEY` / `GOOGLE_GENERATIVE_AI_API_KEY` | – | Only for `npm run agent`. |

## Quality gates
```bash
npm run typecheck && npm run lint && npm test && npm run build
```
**61 tests / 6 files**: path guard & config, scanner (masking, AST, committed `.env`), aria/DOM rules,
JSX fixer (idempotent), SSRF guard, real-Chromium audits (broken page → violations, fixed page → 0),
MCP protocol through the official v2 client (annotations, `outputSchema`, `structuredContent`,
`isError`, dry-run vs apply, stdout purity), and the agent with a mock model (approve → written,
deny / approver crash → untouched, runaway loop stops at exactly 15 steps).
Browser tests are skipped if no Chromium is found — run `npm run browsers` first.

## Docs
- [`AGENTS.md`](AGENTS.md) — rules for coding agents in this folder
- [`project-rules.md`](project-rules.md) — stack, forbidden & required patterns
- [`TASK_DECOMPOSITION.md`](TASK_DECOMPOSITION.md) — work breakdown ↔ commits
- [`AI_FAILURE_AUDIT.md`](AI_FAILURE_AUDIT.md) — 7 audited AI failures (incl. errors in the lab contract)