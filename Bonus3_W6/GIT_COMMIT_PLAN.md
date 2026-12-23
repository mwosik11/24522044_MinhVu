# Git Commit Plan — Bonus3_W6

Run every command **from inside `Bonus3_W6/`**. Commit 13 adds the two workflows at the repository root (`../.github/workflows/`), the only place GitHub runs them. Stage only the listed paths; never `git add .` and never commit `.env`, `node_modules/`, `artifacts/`, `playwright-report/` or `test-results/`.

Each commit was replayed in a clean repository and passes the check shown.

| # | Commit message | Files |
|---:|---|---|
| 1 | `chore(bonus3): scaffold workspace with current MCP v2 SDKs, lockfile and lint rules` | `.gitignore`, `.env.example`, `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.build.json`, `vitest.config.ts`, `eslint.config.js` |
| 2 | `docs(bonus3): add task decomposition, enforced project rules and agent contract` | `TASK_DECOMPOSITION.md`, `project-rules.md`, `AGENTS.md` |
| 3 | `feat(config): validate server and agent environments separately` | `src/config/env.ts`, `tests/env.test.ts` |
| 4 | `feat(security): require allow-listed Origin and Host and a constant-time bearer token` | `src/security/originPolicy.ts`, `src/security/hostPolicy.ts`, `src/security/bearerAuth.ts`, `tests/originPolicy.test.ts`, `tests/hostPolicy.test.ts`, `tests/bearerAuth.test.ts` |
| 5 | `feat(review): deterministic diff audit with hunk-aware file:line findings` | `src/review/staticAudit.ts`, `tests/staticAudit.test.ts` |
| 6 | `feat(github): bounded read-only GitHub pull request client` | `src/github/githubClient.ts`, `tests/githubClient.test.ts` |
| 7 | `feat(mcp): serve read-only PR tools on a stateless MCP 2026-07-28 endpoint` | `src/mcp/tools.ts`, `src/mcp/httpServer.ts`, `src/server.ts`, `tests/helpers.ts`, `tests/httpServer.test.ts` |
| 8 | `feat(agent): connect through the official MCP client pinned to 2026-07-28` | `src/agent/mcpClient.ts`, `tests/mcpClient.test.ts`, `tests/previewTool.test.ts` |
| 9 | `feat(agent): Gemini Interactions loop with snake_case tools and server-owned PR identity` | `src/agent/geminiReview.ts`, `tests/geminiReview.test.ts` |
| 10 | `feat(report): render deterministic review tables with Web Vitals and human sign-off` | `src/review/renderMarkdown.ts`, `src/agent/reviewPullRequest.ts`, `tests/renderMarkdown.test.ts`, `tests/reviewPullRequest.test.ts` |
| 11 | `feat(github): upsert one sticky PR review comment without approve or merge rights` | `src/github/postReviewComment.ts`, `tests/postReviewComment.test.ts` |
| 12 | `feat(preview): Playwright preview audit with INP interaction and Chrome DevTools trace` | `preview-app/Dockerfile`, `preview-app/index.html`, `preview-app/app.js`, `preview-app/styles.css`, `scripts/serve-preview.mjs`, `src/preview/runPreviewAudit.ts`, `playwright.config.ts`, `tests/e2e/preview-audit.spec.ts`, `tests/fixtures/bad-preview/index.html`, `tests/runtimeImports.test.ts` |
| 13 | `ci(bonus3): untrusted PR checks with preview container and trusted read-only AI review` | `../.github/workflows/bonus3-w6-pr-checks.yml`, `../.github/workflows/bonus3-w6-pr-review.yml` |
| 14 | `docs(bonus3): document architecture, GitHub setup and AI failure audit` | `README.md`, `AI_FAILURE_AUDIT.md`, `GIT_COMMIT_PLAN.md` |

## Commands

### 1. chore(bonus3)
```bash
npm ci   # exact versions from package-lock.json
npm run typecheck && npm run lint
git add .gitignore .env.example package.json package-lock.json tsconfig.json tsconfig.build.json vitest.config.ts eslint.config.js
git commit -m "chore(bonus3): scaffold workspace with current MCP v2 SDKs, lockfile and lint rules"
```

### 2. docs(bonus3)
```bash
npm run typecheck && npm run lint
git add TASK_DECOMPOSITION.md project-rules.md AGENTS.md
git commit -m "docs(bonus3): add task decomposition, enforced project rules and agent contract"
```

### 3. feat(config)
```bash
npm run typecheck && npm run lint && npm test
git add src/config/env.ts tests/env.test.ts
git commit -m "feat(config): validate server and agent environments separately"
```

### 4. feat(security)
```bash
npm run typecheck && npm run lint && npm test
git add src/security/originPolicy.ts src/security/hostPolicy.ts src/security/bearerAuth.ts tests/originPolicy.test.ts tests/hostPolicy.test.ts tests/bearerAuth.test.ts
git commit -m "feat(security): require allow-listed Origin and Host and a constant-time bearer token"
```

### 5. feat(review)
```bash
npm run typecheck && npm run lint && npm test
git add src/review/staticAudit.ts tests/staticAudit.test.ts
git commit -m "feat(review): deterministic diff audit with hunk-aware file:line findings"
```

### 6. feat(github)
```bash
npm run typecheck && npm run lint && npm test
git add src/github/githubClient.ts tests/githubClient.test.ts
git commit -m "feat(github): bounded read-only GitHub pull request client"
```

### 7. feat(mcp)
```bash
npm run typecheck && npm run lint && npm test
git add src/mcp/tools.ts src/mcp/httpServer.ts src/server.ts tests/helpers.ts tests/httpServer.test.ts
git commit -m "feat(mcp): serve read-only PR tools on a stateless MCP 2026-07-28 endpoint"
```

### 8. feat(agent)
```bash
npm run typecheck && npm run lint && npm test
git add src/agent/mcpClient.ts tests/mcpClient.test.ts tests/previewTool.test.ts
git commit -m "feat(agent): connect through the official MCP client pinned to 2026-07-28"
```

### 9. feat(agent)
```bash
npm run typecheck && npm run lint && npm test
git add src/agent/geminiReview.ts tests/geminiReview.test.ts
git commit -m "feat(agent): Gemini Interactions loop with snake_case tools and server-owned PR identity"
```

### 10. feat(report)
```bash
npm run typecheck && npm run lint && npm test
git add src/review/renderMarkdown.ts src/agent/reviewPullRequest.ts tests/renderMarkdown.test.ts tests/reviewPullRequest.test.ts
git commit -m "feat(report): render deterministic review tables with Web Vitals and human sign-off"
```

### 11. feat(github)
```bash
npm run typecheck && npm run lint && npm test
git add src/github/postReviewComment.ts tests/postReviewComment.test.ts
git commit -m "feat(github): upsert one sticky PR review comment without approve or merge rights"
```

### 12. feat(preview)
```bash
npx playwright install chromium   # once
npm run typecheck && npm run lint && npm test && npm run e2e
git add preview-app/Dockerfile preview-app/index.html preview-app/app.js preview-app/styles.css scripts/serve-preview.mjs src/preview/runPreviewAudit.ts playwright.config.ts tests/e2e/preview-audit.spec.ts tests/fixtures/bad-preview/index.html tests/runtimeImports.test.ts
git commit -m "feat(preview): Playwright preview audit with INP interaction and Chrome DevTools trace"
```

### 13. ci(bonus3)
```bash
git add ../.github/workflows/bonus3-w6-pr-checks.yml ../.github/workflows/bonus3-w6-pr-review.yml
git commit -m "ci(bonus3): untrusted PR checks with preview container and trusted read-only AI review"
```

### 14. docs(bonus3)
```bash
npm run typecheck && npm run lint && npm test && npm run build
git add README.md AI_FAILURE_AUDIT.md GIT_COMMIT_PLAN.md
git commit -m "docs(bonus3): document architecture, GitHub setup and AI failure audit"
```

After the last commit: `git push`, check *Bonus 3 PR Checks* in GitHub Actions, then record the fix hashes in `AI_FAILURE_AUDIT.md` and commit `docs(bonus3): record fix commit hashes in AI failure audit`.

To see the reviewer working, open a small pull request that touches `Bonus3_W6/**` (for example a branch adding `el.innerHTML = x` to a file): *PR Checks* runs, then *Read-only AI PR Review* posts the table as a comment.

## Follow-up fixes found by the first real run (PR #1)

Commits 1–15 are on `main`. The demo pull request exposed three problems (F-17…F-19); fix them with four more commits:

```bash
npm run typecheck && npm run lint && npm test && npm run e2e

git add src/preview/runPreviewAudit.ts
git commit -m "fix(preview): fall back to the first-input entry so INP is measured on fast CI runners"

git add src/agent/geminiReview.ts src/agent/reviewPullRequest.ts tests/geminiReview.test.ts tests/reviewPullRequest.test.ts
git commit -m "fix(agent): retry transient Gemini 429/503 errors with exponential backoff"

git add src/github/githubClient.ts tests/githubClient.test.ts
git commit -m "fix(github): keep only the newest check run per name in the review table"

git add AI_FAILURE_AUDIT.md README.md GIT_COMMIT_PLAN.md
git commit -m "docs(bonus3): record the PR #1 review run and the follow-up fixes"
```
