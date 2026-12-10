# TASK_DECOMPOSITION.md — HW2 Agentic WebMCP Evidence Copilot

| # | Task | Contract / Acceptance | Commit |
|---|------|-----------------------|--------|
| T-01 | Project rules & WBS | `project-rules.md`, this file, `.gitignore` | `docs(hw2): add project rules, task decomposition and gitignore` |
| T-02 | Server scaffold | Express 5, Mongoose 8, ZodError → 422, read 100/min + write 10/min limits, `GET /api/health` | `chore(hw2-server): scaffold Express 5 + Mongoose 8 with rate limits and zod errors` |
| T-03 | EvidenceReel model | Per-second samples (fps, recoilDeg, syncOffsetMs), `select: false` on frames | `feat(hw2-server): add EvidenceReel schema with per-second telemetry samples` |
| T-04 | Telemetry stats | fps ±1% stability, recoil vs zone baseline, desync > 1 frame | `feat(hw2-server): add telemetry stats service` |
| T-05 | Ban comparison | Sourced ban log, day precision, caveats, no verdict | `feat(hw2-server): add sourced ban log and timeline comparison service` |
| T-06 | Read endpoints | `/reels`, `/reels/:id/telemetry`, `/reels/:id/ban-comparison`, `/case/ban-log` | `feat(hw2-server): expose reels, telemetry and ban comparison endpoints` |
| T-07 | Appeal drafts | Strict Zod, sanitize, injection flags, reel/player match, 201 staged | `feat(hw2-server): add validated and sanitized appeal draft staging` |
| T-08 | Seed | 8 deterministic simulated clips × 60 samples, NOMINAL/MARGINAL/DESYNC mix | `feat(hw2-server): seed deterministic simulated handcam telemetry` |
| T-09 | Server tests | 6 unit tests pass with `npm test` | `test(hw2-server): add unit tests for services and validation` |
| T-10 | Client scaffold | Vite React 19, port 5174, `/api` proxy, tokens | `chore(hw2-client): scaffold Vite React 19 client with proxy and tokens` |
| T-11 | Agent discovery | `public/llms.txt` directory + strict `robots.txt` | `feat(hw2-client): publish llms.txt agent directory and strict robots.txt` |
| T-12 | State & data | Split Context reducer, API client, DataLoader, ReadyGate (CLS 0) | `feat(hw2-client): add split-context state, api client and data loaders` |
| T-13 | Human workspace | Reel picker, telemetry + sparkline, ban comparison, drafts list | `feat(hw2-client): add human evidence workspace panels` |
| T-14 | Agent foundations | WebMCP compat layer, Zod schemas → inputSchema, sanitizer | `feat(hw2-agent): add webmcp compat layer, zod schemas and sanitizer` |
| T-15 | Consent gate | `requestUserInteraction` + native `<dialog>`, Reject is default, Esc rejects | `feat(hw2-agent): add human-in-the-loop consent gate dialog` |
| T-16 | Tools | 3 typed tools, register in `useEffect`, abort on unmount | `feat(hw2-agent): register three typed webmcp evidence tools` |
| T-17 | Agent console | Mode banner, activity log, dev shim + simulator, human appeal form | `feat(hw2-client): add agent console, dev shim simulator and appeal form` |
| T-18 | Audit & docs | `AI_FAILURE_AUDIT.md`, `README.md` | `docs(hw2): add ai failure audit and verification readme` |