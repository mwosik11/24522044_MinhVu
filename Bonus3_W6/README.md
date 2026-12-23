# Bonus3_W6 — Remote MCP Streamable HTTP PR Reviewer

Lab 6 · Bonus Homework 3 (slide 38) · UIT S3T. A **stateless MCP 2026-07-28 server** exposes read-only GitHub pull-request tools over Streamable HTTP. A trusted GitHub Actions job lets **Gemini (Interactions API)** call those tools, adds **Playwright preview evidence** (accessibility snapshot, LCP/CLS/INP, Chrome DevTools trace) and posts an advisory **Markdown review table on the PR**. Merging always needs a human maintainer.

## Architecture

```text
pull_request ──► "Bonus 3 PR Checks"  (UNTRUSTED code · no secrets · contents: read)
                  ├─ npm ci · typecheck · lint · Vitest · build · npm audit · Playwright E2E
                  ├─ docker build/run preview-app  (ephemeral container, --cap-drop ALL)
                  ├─ preview:audit  → ARIA snapshot, a11y issues, LCP/CLS, INP (real click), DevTools trace
                  └─ artifact preview-audit-<head sha>
        │ workflow_run (definition from the default branch)
        ▼
"Bonus 3 Read-only AI PR Review"  (TRUSTED · PR code never checked out)
  job ai-review   permissions: contents/pull-requests/checks/actions = read
   ├─ resolve PR by head SHA (works for forks)      ├─ one-off random MCP bearer token (masked)
   ├─ MCP server on 127.0.0.1:4300  (GitHub read token only, no Gemini key)
   └─ review CLI ──MCP client (pinned 2026-07-28)──► POST /mcp ──► 4 read-only tools
          └─ Gemini Interactions loop (snake_case function declarations, store:false, ≤5 rounds)
  job publish     permissions: pull-requests: write ONLY
   └─ upsert ONE sticky PR comment with the report   (never approve / request changes / merge)
```

## POST /mcp — what is enforced

| Check | Result | Where |
|---|---|---|
| `Host` not in the allow-list (DNS rebinding) | **403** | `src/security/hostPolicy.ts` |
| `Origin` missing or not pre-approved (Guardrail 02) | **403** | `src/security/originPolicy.ts` |
| Bearer token missing/wrong (constant-time compare) | **401** + `WWW-Authenticate` | `src/security/bearerAuth.ts` |
| `MCP-Protocol-Version` header ↔ `params._meta` version, `Mcp-Method` ↔ `method`, `Mcp-Name` ↔ `params.name` | **400 / -32020** | SDK `createMcpHandler({ legacy: 'reject' })` |
| 2025-era `initialize` handshake or unknown revision | **-32022** (supported: `2026-07-28`) | SDK |
| `GET /mcp` (no session stream in the stateless profile) | **405** | `src/mcp/httpServer.ts` |

A fresh `McpServer` is created for every request: there are no protocol sessions to hijack.

### Read-only tools (snake_case, `readOnlyHint: true`, `destructiveHint: false`)

| Tool | Returns |
|---|---|
| `get_pull_request_context` | PR metadata + changed files with bounded patches (`patchTruncated` / `patchUnavailable` flags) |
| `get_pull_request_checks` | check runs of the head commit |
| `audit_pull_request_diff` | deterministic findings on **added** lines with `file:line` (unsafe HTML sinks, bundled secrets, hard-coded keys, private keys, eval, React 19 / GridFS / Heroku / Firebase v8 regressions, img without alt, debug logging) |
| `get_preview_audit` | the Playwright evidence JSON (Zod-validated, ≤256 KiB, must stay inside the workspace, symlinks refused) |

## Run it locally

```bash
cd Bonus3_W6
npm ci
cp .env.example .env               # set GITHUB_TOKEN (read-only) and MCP_ACCESS_TOKEN=$(openssl rand -hex 32)
npm run dev                        # MCP server on http://127.0.0.1:4300/mcp

# second terminal — optional preview evidence
npm run preview:serve              # preview app on http://127.0.0.1:4173
npx playwright install chromium    # once
npm run preview:audit              # writes artifacts/preview-audit.json + preview-trace.json

# third terminal — review a real PR (GEMINI_API_KEY optional)
npm run review:pr -- <owner> <repo> <pull_number>   # writes artifacts/pr-<n>-review.md
```

Open `artifacts/preview-trace.json` in Chrome DevTools → Performance → *Load profile* to inspect the trace.

## Verification

```bash
npm run typecheck && npm run lint && npm test && npm run build
npm run e2e
```

| Suite | Proves |
|---|---|
| `tests/httpServer.test.ts` | 403 without/with foreign Origin and for a rebound Host, 401, -32020 for each header/body mismatch, -32022 for `initialize` and unknown revisions, 4 read-only snake_case tools, findings with line numbers, `..` owner/repo rejected, 405 on GET |
| `tests/mcpClient.test.ts` | the official v2 client pinned to 2026-07-28 works end to end; wrong Origin or token cannot connect |
| `tests/geminiReview.test.ts` | snake_case declarations = MCP tools, `store:false`, PR identity forced server-side, non-allow-listed tool refused, tool errors survive, 5-round budget, transient 503/429 retried with backoff (permanent errors not) |
| `tests/reviewPullRequest.test.ts` | report without a key, with Gemini, and when Gemini fails |
| `tests/postReviewComment.test.ts` | one sticky comment (create → edit), human look-alikes ignored, no review/merge endpoints |
| `tests/previewTool.test.ts` | valid artifact accepted (also when the workspace path is a symlink, as on macOS); traversal, symlink escape and invalid JSON refused |
| `tests/githubClient.test.ts`, `staticAudit`, `renderMarkdown`, `originPolicy`, `hostPolicy`, `bearerAuth`, `env`, `runtimeImports` | bounded read-only GitHub access, hunk-aware line numbers, Web Vitals thresholds, escaping of untrusted text, config validation, modules load under real Node ESM |
| `tests/e2e/preview-audit.spec.ts` (Playwright) | preview app: ARIA snapshot, LCP, INP from a real interaction, DevTools trace with >100 events; broken fixture: missing names/alt/labels/lang and console errors detected; the CLI writes both artifacts |

## GitHub setup (once)

1. **Secret** `GEMINI_API_KEY` (Settings → Secrets and variables → Actions). Without it the bot still posts the deterministic tables.
2. Optional **variables**: `GEMINI_MODEL`, `PREVIEW_BASE_URL` (use an external preview), `PREVIEW_DOCKERFILE` / `PREVIEW_CONTEXT` / `PREVIEW_CONTAINER_PORT` (preview another app).
3. **Branch protection** on `main` (Settings → Branches → Add rule): *Require a pull request before merging* → *Require approvals: 1*, *Require status checks: "Build, tests and preview audit (no secrets)"*, *Do not allow bypassing*. The bot's token can comment but cannot approve, push or merge.
4. Settings → Actions → General → *Fork pull request workflows*: keep "Require approval for first-time contributors".

## Files
`TASK_DECOMPOSITION.md` (slide 38 → task → proof) · `project-rules.md` (rules + what enforces them) · `AGENTS.md` (agent instructions) · `AI_FAILURE_AUDIT.md` (defects found and fixed) · `GIT_COMMIT_PLAN.md`.
