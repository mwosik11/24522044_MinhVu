# Git Commit Plan — MiniProject_W6 (S3T Pulse)

Run every command **from inside `MiniProject_W6/`**. Commit 17 adds the workflow at the repository root (`../.github/workflows/`). Stage only the listed paths — never `git add .` — and never commit `.env`, `node_modules/`, `dist/`, `dist-e2e/`, `playwright-report/`, `test-results/` or `.lighthouse/` (all gitignored).

Every commit was replayed in a clean repository and passes the check shown.

| # | Commit message | Files |
|---:|---|---|
| 1 | `docs(capstone): add root agent contract, enforced project rules and milestone decomposition` | `AGENTS.md`, `project-rules.md`, `TASK_DECOMPOSITION.md` |
| 2 | `chore(capstone): scaffold npm workspaces monorepo with strict TypeScript, ESLint guardrails and lockfile` | `package.json`, `package-lock.json`, `tsconfig.base.json`, `eslint.config.js`, … (19 files) |
| 3 | `feat(contracts): share Zod runtime contracts between web and api` | `packages/contracts/src/index.ts`, `packages/contracts/tests/contracts.test.ts` |
| 4 | `feat(api): validate config lazily and model posts, reels and streaks with createdAt and clientRequestId indexes` | `apps/api/src/config/env.ts`, `apps/api/src/db/mongo.ts`, `apps/api/src/models/index.ts`, `apps/api/tests/env.test.ts` |
| 5 | `feat(api): crisis tracker maths and MongoDB repository with transactional $inc petitions` | `apps/api/src/services/tracker.ts`, `apps/api/src/services/repository.ts`, `apps/api/src/services/mongoRepository.ts` |
| 6 | `feat(api): Express 5 routes behind the Firebase Bearer guard with signed R2 uploads` | `apps/api/src/middleware/auth.ts`, `apps/api/src/services/mediaSigner.ts`, `apps/api/src/routes/respond.ts`, `apps/api/src/routes/api.ts`, … (8 files) |
| 7 | `feat(realtime): pipe fullDocument Change Streams to Pusher channels` | `apps/api/src/realtime/publisher.ts`, `apps/api/src/realtime/changeStreams.ts`, `apps/api/src/realtime/mongoSources.ts`, `apps/api/tests/changeStreams.test.ts` |
| 8 | `feat(api): server bootstrap, idempotent seed and replica-set integration tests` | `apps/api/src/server.ts`, `apps/api/src/scripts/seed.ts`, `apps/api/src/scripts/seedData.ts`, `apps/api/tests/integration/mongo.int.test.ts` |
| 9 | `feat(web): Zod API client, Split Context store and Firebase auth` | `apps/web/src/lib/config.ts`, `apps/web/src/lib/api.ts`, `apps/web/src/lib/useApi.ts`, `apps/web/src/lib/uploadDirect.ts`, … (18 files) |
| 10 | `feat(webmcp): consent-gated browser agent tools with native dialog and llms.txt` | `apps/web/src/agent/modelContext.ts`, `apps/web/src/agent/consent.ts`, `apps/web/src/agent/ConsentDialog.tsx`, `apps/web/src/agent/ConsentDialog.module.css`, … (8 files) |
| 11 | `feat(tracker): Man Dan FC streak counter, relegation table and optimistic fan feed` | `apps/web/src/features/tracker/LeagueTable.tsx`, `apps/web/src/features/tracker/StreakSummary.tsx`, `apps/web/src/features/tracker/Composer.tsx`, `apps/web/src/features/tracker/FanFeed.tsx`, `apps/web/src/features/tracker/TrackerPage.tsx`, `apps/web/src/features/tracker/Tracker.module.css` |
| 12 | `feat(reels): 60fps Handcam player with recoil telemetry HUD and direct uploads` | `apps/web/src/features/reels/telemetry.ts`, `apps/web/src/features/reels/ReelPlayer.tsx`, `apps/web/src/features/reels/UploadReel.tsx`, `apps/web/src/features/reels/ReelsPage.tsx`, `apps/web/src/features/reels/Reels.module.css`, `apps/web/tests/telemetry.test.ts` |
| 13 | `feat(dossiers): dynamic dossier route, evidence form state machine and atomic petitions` | `apps/web/src/features/dossiers/evidenceForm.ts`, `apps/web/src/features/dossiers/EvidenceForm.tsx`, `apps/web/src/features/dossiers/PetitionCard.tsx`, `apps/web/src/features/dossiers/DossiersPage.tsx`, … (8 files) |
| 14 | `feat(web): accessible app shell, React Router v7 routes and Sentry Core Web Vitals` | `apps/web/index.html`, `apps/web/public/favicon.svg`, `apps/web/src/main.tsx`, `apps/web/src/observability/sentry.ts`, … (16 files) |
| 15 | `feat(mcp-audit): custom MCP Server v2 QA tools and ToolLoopAgent bounded by stopWhen` | `packages/mcp-audit/src/config.ts`, `packages/mcp-audit/src/workspace.ts`, `packages/mcp-audit/src/tools/net.ts`, `packages/mcp-audit/src/tools/scanSecrets.ts`, … (16 files) |
| 16 | `test(e2e): Playwright accessibility and flow suites with a contract mock API and Lighthouse gate` | `playwright.config.ts`, `tests/mock-api/server.mjs`, `tests/e2e/helpers.ts`, `tests/e2e/a11y.spec.ts`, … (8 files) |
| 17 | `ci(capstone): multi-stage workflow and Vercel + Render staging configs` | `../.github/workflows/miniproject-w6-ci.yml`, `vercel.json`, `render.yaml` |
| 18 | `docs(capstone): document architecture, rubric evidence, deployment and AI failure audit` | `README.md`, `AI_FAILURE_AUDIT.md`, `GIT_COMMIT_PLAN.md` |

## Commands

### 1. docs(capstone)
```bash
git add AGENTS.md \
  project-rules.md \
  TASK_DECOMPOSITION.md
git commit -m "docs(capstone): add root agent contract, enforced project rules and milestone decomposition"
```

### 2. chore(capstone)
```bash
npm ci   # exact versions from package-lock.json
npm run lint
git add package.json \
  package-lock.json \
  tsconfig.base.json \
  eslint.config.js \
  .gitignore \
  .env.example \
  packages/contracts/package.json \
  packages/contracts/tsconfig.json \
  apps/api/package.json \
  apps/api/tsconfig.json \
  apps/api/vitest.config.ts \
  apps/api/vitest.integration.config.ts \
  apps/web/package.json \
  apps/web/tsconfig.json \
  apps/web/vite.config.ts \
  apps/web/vitest.config.ts \
  packages/mcp-audit/package.json \
  packages/mcp-audit/tsconfig.json \
  packages/mcp-audit/vitest.config.ts
git commit -m "chore(capstone): scaffold npm workspaces monorepo with strict TypeScript, ESLint guardrails and lockfile"
```

### 3. feat(contracts)
```bash
npm run lint && npm run typecheck && npm test
git add packages/contracts/src/index.ts \
  packages/contracts/tests/contracts.test.ts
git commit -m "feat(contracts): share Zod runtime contracts between web and api"
```

### 4. feat(api)
```bash
npm run lint && npm run typecheck && npm test
git add apps/api/src/config/env.ts \
  apps/api/src/db/mongo.ts \
  apps/api/src/models/index.ts \
  apps/api/tests/env.test.ts
git commit -m "feat(api): validate config lazily and model posts, reels and streaks with createdAt and clientRequestId indexes"
```

### 5. feat(api)
```bash
npm run lint && npm run typecheck && npm test
git add apps/api/src/services/tracker.ts \
  apps/api/src/services/repository.ts \
  apps/api/src/services/mongoRepository.ts
git commit -m 'feat(api): crisis tracker maths and MongoDB repository with transactional $inc petitions'
```

### 6. feat(api)
```bash
npm run lint && npm run typecheck && npm test
git add apps/api/src/middleware/auth.ts \
  apps/api/src/services/mediaSigner.ts \
  apps/api/src/routes/respond.ts \
  apps/api/src/routes/api.ts \
  apps/api/src/app.ts \
  apps/api/tests/fakes.ts \
  apps/api/tests/api.test.ts \
  apps/api/tests/tracker.test.ts
git commit -m "feat(api): Express 5 routes behind the Firebase Bearer guard with signed R2 uploads"
```

### 7. feat(realtime)
```bash
npm run lint && npm run typecheck && npm test
git add apps/api/src/realtime/publisher.ts \
  apps/api/src/realtime/changeStreams.ts \
  apps/api/src/realtime/mongoSources.ts \
  apps/api/tests/changeStreams.test.ts
git commit -m "feat(realtime): pipe fullDocument Change Streams to Pusher channels"
```

### 8. feat(api)
```bash
npm run lint && npm run typecheck && npm test
git add apps/api/src/server.ts \
  apps/api/src/scripts/seed.ts \
  apps/api/src/scripts/seedData.ts \
  apps/api/tests/integration/mongo.int.test.ts
git commit -m "feat(api): server bootstrap, idempotent seed and replica-set integration tests"
```

### 9. feat(web)
```bash
npm run lint && npm run typecheck && npm test
git add apps/web/src/lib/config.ts \
  apps/web/src/lib/api.ts \
  apps/web/src/lib/useApi.ts \
  apps/web/src/lib/uploadDirect.ts \
  apps/web/src/state/pulseReducer.ts \
  apps/web/src/state/pulseContext.ts \
  apps/web/src/state/usePulse.ts \
  apps/web/src/state/PulseStore.tsx \
  apps/web/src/auth/authContext.ts \
  apps/web/src/auth/useAuth.ts \
  apps/web/src/auth/AuthProvider.tsx \
  apps/web/src/auth/firebase.ts \
  apps/web/src/styles/tokens.css \
  apps/web/src/styles/global.css \
  apps/web/tests/setup.ts \
  apps/web/tests/fixtures.ts \
  apps/web/tests/pulseReducer.test.ts \
  apps/web/tests/api.test.ts
git commit -m "feat(web): Zod API client, Split Context store and Firebase auth"
```

### 10. feat(webmcp)
```bash
npm run lint && npm run typecheck && npm test
git add apps/web/src/agent/modelContext.ts \
  apps/web/src/agent/consent.ts \
  apps/web/src/agent/ConsentDialog.tsx \
  apps/web/src/agent/ConsentDialog.module.css \
  apps/web/src/agent/pulseTools.ts \
  apps/web/src/agent/useWebMcpTools.ts \
  apps/web/public/llms.txt \
  apps/web/tests/webmcp.test.tsx
git commit -m "feat(webmcp): consent-gated browser agent tools with native dialog and llms.txt"
```

### 11. feat(tracker)
```bash
npm run lint && npm run typecheck && npm test
git add apps/web/src/features/tracker/LeagueTable.tsx \
  apps/web/src/features/tracker/StreakSummary.tsx \
  apps/web/src/features/tracker/Composer.tsx \
  apps/web/src/features/tracker/FanFeed.tsx \
  apps/web/src/features/tracker/TrackerPage.tsx \
  apps/web/src/features/tracker/Tracker.module.css
git commit -m "feat(tracker): Man Dan FC streak counter, relegation table and optimistic fan feed"
```

### 12. feat(reels)
```bash
npm run lint && npm run typecheck && npm test
git add apps/web/src/features/reels/telemetry.ts \
  apps/web/src/features/reels/ReelPlayer.tsx \
  apps/web/src/features/reels/UploadReel.tsx \
  apps/web/src/features/reels/ReelsPage.tsx \
  apps/web/src/features/reels/Reels.module.css \
  apps/web/tests/telemetry.test.ts
git commit -m "feat(reels): 60fps Handcam player with recoil telemetry HUD and direct uploads"
```

### 13. feat(dossiers)
```bash
npm run lint && npm run typecheck && npm test
git add apps/web/src/features/dossiers/evidenceForm.ts \
  apps/web/src/features/dossiers/EvidenceForm.tsx \
  apps/web/src/features/dossiers/PetitionCard.tsx \
  apps/web/src/features/dossiers/DossiersPage.tsx \
  apps/web/src/features/dossiers/DossierPage.tsx \
  apps/web/src/features/dossiers/StatusChip.tsx \
  apps/web/src/features/dossiers/Dossiers.module.css \
  apps/web/tests/evidenceForm.test.ts
git commit -m "feat(dossiers): dynamic dossier route, evidence form state machine and atomic petitions"
```

### 14. feat(web)
```bash
npm run lint && npm run typecheck && npm test && npm run build -w apps/web
git add apps/web/index.html \
  apps/web/public/favicon.svg \
  apps/web/src/main.tsx \
  apps/web/src/observability/sentry.ts \
  apps/web/src/realtime/useRealtime.ts \
  apps/web/src/components/AuthButton.tsx \
  apps/web/src/components/RealtimeBadge.tsx \
  apps/web/src/app/Layout.tsx \
  apps/web/src/app/Layout.module.css \
  apps/web/src/app/routes.tsx \
  apps/web/src/app/NotFound.tsx \
  apps/web/src/app/RouteError.tsx \
  apps/web/src/app/Fallback.tsx \
  apps/web/src/features/home/HomePage.tsx \
  apps/web/src/features/home/Home.module.css \
  apps/web/tests/components.test.tsx
git commit -m "feat(web): accessible app shell, React Router v7 routes and Sentry Core Web Vitals"
```

### 15. feat(mcp-audit)
```bash
npm run lint && npm run typecheck && npm test
npm run check -w packages/mcp-audit -- guardrails && npm run check -w packages/mcp-audit -- secrets
git add packages/mcp-audit/src/config.ts \
  packages/mcp-audit/src/workspace.ts \
  packages/mcp-audit/src/tools/net.ts \
  packages/mcp-audit/src/tools/scanSecrets.ts \
  packages/mcp-audit/src/tools/checkGuardrails.ts \
  packages/mcp-audit/src/tools/probeApiAuth.ts \
  packages/mcp-audit/src/tools/auditA11y.ts \
  packages/mcp-audit/src/createServer.ts \
  packages/mcp-audit/src/server.ts \
  packages/mcp-audit/src/agent/auditAgent.ts \
  packages/mcp-audit/src/agent/mcpTools.ts \
  packages/mcp-audit/src/agent/cli.ts \
  packages/mcp-audit/src/cli/check.ts \
  packages/mcp-audit/tests/helpers.ts \
  packages/mcp-audit/tests/tools.test.ts \
  packages/mcp-audit/tests/agent.test.ts
git commit -m "feat(mcp-audit): custom MCP Server v2 QA tools and ToolLoopAgent bounded by stopWhen"
```

### 16. test(e2e)
```bash
npx playwright install chromium   # once
npm run e2e && npm run lighthouse
git add playwright.config.ts \
  tests/mock-api/server.mjs \
  tests/e2e/helpers.ts \
  tests/e2e/a11y.spec.ts \
  tests/e2e/flows.spec.ts \
  tests/e2e/webmcp.spec.ts \
  tests/e2e/fixtures/handcam-60fps.webm \
  tests/lighthouse/run-lighthouse.mjs
git commit -m "test(e2e): Playwright accessibility and flow suites with a contract mock API and Lighthouse gate"
```

### 17. ci(capstone)
```bash
git add ../.github/workflows/miniproject-w6-ci.yml \
  vercel.json \
  render.yaml
git commit -m "ci(capstone): multi-stage workflow and Vercel + Render staging configs"
```

### 18. docs(capstone)
```bash
npm run lint && npm run typecheck && npm test && npm run build -w apps/web
git add README.md \
  AI_FAILURE_AUDIT.md \
  GIT_COMMIT_PLAN.md
git commit -m "docs(capstone): document architecture, rubric evidence, deployment and AI failure audit"
```

### 19. fix(web) — added after the 18 commits above, found by the pre-push check on macOS
```bash
npm run lint && npm run typecheck && npm test
git add apps/web/src/features/dossiers/evidenceForm.ts \
  apps/web/src/features/dossiers/evidenceFormMachine.ts \
  apps/web/src/features/dossiers/EvidenceForm.tsx \
  apps/web/tests/evidenceForm.test.ts \
  apps/web/tests/fileNames.test.ts \
  AI_FAILURE_AUDIT.md \
  README.md \
  GIT_COMMIT_PLAN.md
git commit -m "fix(web): rename the evidence form state machine so macOS resolves ./EvidenceForm to the component"
```
(`git add` of the old path stages its removal; Git records the pair as a rename.)

### 20. fix(api) — found while configuring R2 CORS for the deploy
```bash
npm run lint && npm run typecheck && npm test
git add apps/api/src/services/mediaSigner.ts \
  apps/api/tests/mediaSigner.test.ts \
  AI_FAILURE_AUDIT.md \
  README.md \
  GIT_COMMIT_PLAN.md
git commit -m "fix(api): presign R2 uploads without the SDK default CRC32 checksum"
```

After the last commit: `git push`, check **MiniProject S3T Pulse CI** in GitHub Actions (3 jobs), then record the fix hashes in `AI_FAILURE_AUDIT.md` and commit `docs(capstone): record fix commit hashes in AI failure audit`.
