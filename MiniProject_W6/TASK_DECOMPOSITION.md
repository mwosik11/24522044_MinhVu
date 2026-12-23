# Task decomposition — S3T Pulse (slides 40–44)

| Milestone (slide 43) | Task | Implementation | Proof |
|---|---|---|---|
| **M1 Core foundations** | Vite + React 19 `createRoot`, TS strict | `apps/web/src/main.tsx`, `tsconfig.base.json` | `npm run typecheck`, `check_guardrails` |
| | React Router v7 layouts, dynamic `/dossier/:id`, lazy routes | `app/routes.tsx`, `DossierPage.tsx` | `flows.spec.ts` (routing, unknown id, 404) |
| | Split Context (`useReducer`, separate state/dispatch contexts) | `state/*`, `auth/*` | `pulseReducer.test.ts` |
| | WCAG shell: landmarks, skip link, `@container` sliding drawer, 44 px targets, dark-theme contrast | `app/Layout.tsx`, `styles/*` | `a11y.spec.ts`, Lighthouse = 100 |
| **M2 Media & feeds** | Signed R2 direct uploads (zero RAM) | `POST /api/media/sign`, `lib/uploadDirect.ts` | `api.test.ts` |
| | 60 fps Handcam reels + recoil telemetry HUD | `features/reels/*` | `telemetry.test.ts`, `flows.spec.ts` (measured fps) |
| | Man Dan FC crisis tracker: losing streak, second-from-bottom delta, fan reaction feed | `services/tracker.ts`, `features/tracker/*` | `tracker.test.ts`, `components.test.tsx`, `flows.spec.ts` |
| | Atomic `$inc` petitions, verified dossiers | `mongoRepository.ts`, `features/dossiers/*` | `mongo.int.test.ts`, `flows.spec.ts` |
| | Change Streams → Pusher | `realtime/*` (API), `realtime/useRealtime.ts` (web) | `changeStreams.test.ts`, `mongo.int.test.ts` |
| **M3 Dual agents** | WebMCP tools with `requestUserInteraction` consent, `/llms.txt` | `agent/*`, `public/llms.txt` | `webmcp.test.tsx`, `webmcp.spec.ts` |
| | Custom MCP Server v2 + ToolLoopAgent with `stopWhen` | `packages/mcp-audit` | `agent.test.ts`, `tools.test.ts` |
| | Root `AGENTS.md` with tool schemas and limits | `AGENTS.md` | review |
| **M4 CI/CD & hardening** | Multi-stage GitHub Actions: lint/types/unit → MongoDB integration + 401 probe → Playwright + Lighthouse | `.github/workflows/miniproject-w6-ci.yml` | CI run |
| | Sentry errors + Core Web Vitals | `observability/sentry.ts`, `main.tsx` | Sentry dashboard (DSN) |
| | Live staging: Vercel (web) + Render (API) | `vercel.json`, `render.yaml` | deployed URLs |
| | `AI_FAILURE_AUDIT.md` | `AI_FAILURE_AUDIT.md` | — |

## Data layer (slide 42, card 3)
MongoDB 8 replica set: `posts`, `reels`, `streaks` indexed on `createdAt` and a unique `clientRequestId`; plus `teams`,
`matches`, `dossiers`, `petitions`, `petition_signatures`. PostgreSQL (optional in the brief) is not used here; the
Prisma RBAC + immutable audit design is delivered in Bonus2_W6.
