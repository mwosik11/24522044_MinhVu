# S3T Pulse — Verified Civic & Media Hub (Lab 6 capstone mini project)

UIT S3T · Lab 6 slides 40–44 · one TypeScript-strict monorepo that unifies Labs 1–6.
**Track A** — verified civic dossiers, atomic petitions and 60 fps Handcam POV reels with a recoil telemetry HUD.
**Track B** — the Man Dan FC crisis & streak tracker: losing-streak counter, second-from-bottom table delta and a live fan reaction feed.
All clubs, teams and dossiers are fictional demo data.

```text
MiniProject_W6/                       (slide 43 tree: s3t-pulse-capstone/)
├── AGENTS.md  AI_FAILURE_AUDIT.md  TASK_DECOMPOSITION.md  project-rules.md
├── apps/web          React 19 createRoot · React Router v7 · Split Context · Zod · WebMCP · Sentry CWV
├── apps/api          Express 5 · Mongoose (MongoDB 8 replica set) · Firebase Bearer guard · R2 presigner · Change Streams → Pusher
├── packages/contracts  Zod runtime contracts shared by web and api
├── packages/mcp-audit  Custom MCP Server v2 (read-only QA tools) + Gemini ToolLoopAgent (stopWhen)
├── tests/e2e         Playwright accessibility & flow suites (+ mock API, Lighthouse gate)
└── (repo root) .github/workflows/miniproject-w6-ci.yml
```

## Four-layer contract (slide 42)

| Layer | What runs | Where |
|---|---|---|
| Frontend | React 19 `createRoot` with Sentry root error hooks, React Router v7 (lazy routes, `/dossier/:id`), Split Context + pure `useReducer`, Zod-parsed responses, native `<dialog>`, 60 fps reels, crisis tracker | `apps/web` |
| Backend & media | Express 5 async handlers, Firebase ID-token Bearer guard (401), presigned R2 `PUT` (Content-Type/Length signed), atomic `$inc` petitions in transactions, Change Streams → Pusher | `apps/api` |
| Data | MongoDB 8: `posts`, `reels`, `streaks` indexed on `createdAt` + unique `clientRequestId`; `teams`, `matches`, `dossiers`, `petitions`, `petition_signatures` | `apps/api/src/models` |
| Dual agents | WebMCP tools with `requestUserInteraction` consent + `/llms.txt`; Custom MCP Server v2 + `ToolLoopAgent` bounded by `stopWhen`, rules in root `AGENTS.md` | `apps/web/src/agent`, `packages/mcp-audit` |

## Rubric map (slide 44)

| Scorecard | Evidence |
|---|---|
| **1 Frontend, TS strict & a11y** | `createRoot` in `main.tsx`; zero `any` (ESLint + `check_guardrails`); Zod on every response (`lib/api.ts`) and form (`evidenceFormMachine.ts`); axe WCAG 2.2 AA = 0 violations on every route (desktop + mobile); 44 px targets test; **Lighthouse accessibility 100** on all 5 routes |
| **2 Signed media & API** | `POST /api/media/sign` → browser uploads straight to R2 (no bytes through the API, `multer` banned); Express 5 + Mongoose models; 401 on all 6 mutating routes (unit tests + CI probe of the running server) |
| **3 Dual agents** | 4 WebMCP tools, 2 mutating behind a native consent dialog (unit + E2E); MCP Server v2 with 4 read-only tools; ToolLoopAgent `stopWhen: [hasToolCall('final_report'), isStepCount(10)]`; tool schemas and limits in `AGENTS.md` |
| **4 CI, Sentry, audit** | 3-stage workflow (verify → MongoDB integration + probe → Playwright + Lighthouse); Sentry ErrorBoundary + route `errorElement` + CWV tracing; `AI_FAILURE_AUDIT.md` |
| **Integrity guardrails (−20)** | `scan_secrets` + `check_guardrails` run in CI: no credentials, no Heroku URLs, no gridfs-stream, every agent write gated |

## Design system

"Matchday bulletin": municipal signage meets a stadium scoreboard. Tokens live in `apps/web/src/styles/tokens.css`.

- **Colour carries the storyline**: civic green `#0b6b50` = Track A (dossiers, reels), club red `#b4122f` = Track B (Man Dan FC), on cool paper `#eef1f4` with ink `#16202a`. Every text pair is ≥ 4.5:1 (measured), and colour never works alone: zones, statuses and the active page also have words, lines or shapes.
- **Type**: Barlow for reading, Barlow Condensed for headings, numbers and navigation. Both are self-hosted through `@fontsource` (no third-party font request; Latin and Vietnamese subsets).
- **One loud element**: the dark scoreboard with the streak number and its "L" form guide. Everything else is quiet sheets with a 6 px storyline strip.
- Layout responds to the app shell's width (`@container shell`), not the viewport; the activity panel only takes a column while it is open.

## Run locally

Requirements: Node ≥ 22.12, a MongoDB **replica set** (MongoDB Atlas, or `docker run -d -p 27017:27017 mongo:8 --replSet rs0` + `rs.initiate()`).

```bash
cd MiniProject_W6
npm ci
cp .env.example .env            # one .env for api, web (VITE_*) and the audit agent
npm run seed                    # league table, tracker snapshot, dossiers, petitions, welcome post
npm run dev:api                 # http://127.0.0.1:4000/api/health
npm run dev:web                 # http://localhost:5173 (Vite proxies /api to the API)
```

If `npm run dev:web` reports `Port 5173 is already in use`, another Vite app is still running: stop it (`lsof -nP -iTCP:5173 -sTCP:LISTEN` shows which) or set `WEB_PORT=5174` in `.env`.

Without `S3_*` the upload endpoint answers 503; without `PUSHER_*` Change Stream deltas are only logged; without
`VITE_FIREBASE_*` sign-in is disabled (all reads still work). Admins (`ADMIN_UIDS`) record results:

```bash
curl -X POST http://127.0.0.1:4000/api/tracker/matches -H "Authorization: Bearer $ID_TOKEN" -H 'Content-Type: application/json' \
  -d '{"matchId":"md-17","opponentId":"harbour-city","goalsFor":0,"goalsAgainst":1,"playedAt":"2026-12-27T15:00:00Z"}'
```

The tracker, streak counter and activity drawer update live through the `pulse-tracker` channel.

## Verify

| Command | Proves |
|---|---|
| `npm run lint && npm run typecheck` | ESLint 10 (strict TS, jsx-a11y strict, integrity bans) and strict TypeScript in 4 workspaces |
| `npm test` | 88 unit tests: contracts, API (401 × 6 routes, idempotency, contract guard, CORS incl. Sentry trace headers, zero-RAM, R2 presign without default checksum), Change Stream bridge, tracker maths, web reducer/API client/WebMCP consent/components/file-name casing, MCP tools + agent `stopWhen` |
| `npm run test:integration` (needs `MONGODB_TEST_URI`) | transactions, 20 concurrent signatures counted once, rollback, idempotent posts/evidence/matches, Change Stream deltas |
| `npm run build:e2e -w apps/web && npm run e2e` | 27 Playwright tests: axe on every route (desktop + mobile), skip link, 44 px targets, no overflow, tracker, optimistic post, petition, evidence form, 404s, real fps HUD, WebMCP consent (Deny / Approve / Esc) |
| `npm run lighthouse` | accessibility ≥ 95 (currently 100) on `/`, `/tracker`, `/reels`, `/dossiers`, `/dossier/:id` |
| `npm run check -w packages/mcp-audit -- guardrails` · `secrets` · `probe <url>` | integrity gates with the MCP tool functions |
| `npm run audit:agent -- --api … --web …` | the Gemini ToolLoopAgent over the MCP server (needs `GOOGLE_GENERATIVE_AI_API_KEY`) |

## Deploy (live staging)

**API → Render** (persistent process for Change Streams)
1. MongoDB Atlas → Network Access: allow Render (0.0.0.0/0 for the free plan). Use a database name such as `miniproject_w6` in `MONGODB_URI`.
2. Render → New → **Blueprint** → this repository → Blueprint path `MiniProject_W6/render.yaml`.
3. Fill the `sync: false` variables (Mongo, Firebase project id, R2, Pusher, `CORS_ORIGINS` = the Vercel URL, `ADMIN_UIDS`, `SENTRY_DSN`).
4. Run the seed once from your laptop against the same `MONGODB_URI`: `npm run seed`. Health: `https://<service>.onrender.com/api/health`.

**Web → Vercel**
1. Vercel → Add New Project → this repository → **Root Directory `MiniProject_W6`** (`vercel.json` sets install/build/output and SPA rewrites).
2. Environment variables: `VITE_API_BASE_URL=https://<service>.onrender.com`, `VITE_FIREBASE_*`, `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER`, `VITE_SENTRY_DSN`, `VITE_SENTRY_ENVIRONMENT=staging`.
3. Firebase console → Authentication → Settings → **Authorized domains**: add the Vercel domain.
4. Cloudflare R2 bucket → CORS: allow `PUT` with headers `Content-Type` from the Vercel origin and `http://localhost:5173`.

**Sentry**: create a React project (web DSN → `VITE_SENTRY_DSN`) and optionally a Node project (`SENTRY_DSN` on Render).
Errors appear under Issues; LCP / CLS / INP under Performance → Web Vitals.

## Security notes
- Firebase ID tokens are verified on every mutating route; identity, author and signer always come from the token.
- Admin = `ADMIN_UIDS` on the server, never a client claim. CORS is an explicit allow-list; Helmet headers on the API.
- Media URLs stored in posts/reels must start with `CDN_PUBLIC_BASE_URL/` (only objects we signed).
- Pusher payloads never contain signer uids; oversized documents are sent as id-only deltas.
- Limits: the Change Stream resume token lives in memory (a restart resumes from "now"); Render free instances sleep when idle.

See `AGENTS.md` (agent contract), `project-rules.md`, `TASK_DECOMPOSITION.md`, `AI_FAILURE_AUDIT.md`, `GIT_COMMIT_PLAN.md`.
