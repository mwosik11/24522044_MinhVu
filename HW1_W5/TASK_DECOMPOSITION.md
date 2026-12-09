# TASK_DECOMPOSITION.md — HW1 #JusticeForHimassTanVuu Telemetry Reels

| # | Task | Contract / Acceptance | Commit |
|---|------|-----------------------|--------|
| T-01 | Project rules & WBS | `project-rules.md`, this file, `.gitignore` | `docs(hw1): add project rules, task decomposition and gitignore` |
| T-02 | Server scaffold | Express 5, Mongoose 8, fail-fast env, error handler, `GET /api/health` → 200 | `chore(hw1-server): scaffold Express 5 + Mongoose 8 with env guard` |
| T-03 | EvidenceReel model | Numeric telemetry, `endorsements >= 0`, timestamps, index `{createdAt:-1, endorsements:-1}` | `feat(hw1-server): add EvidenceReel schema with numeric telemetry` |
| T-04 | AppealSignature model | Unique index `{reelId, voterHash}`, indexes built before listening | `feat(hw1-server): add AppealSignature model with compound unique index` |
| T-05 | List reels API | `GET /api/v2/reels` whitelists `player`/`stage`, returns `endorsedByMe` | `feat(hw1-server): add GET reels endpoint with whitelisted filters` |
| T-06 | Endorse API | `PATCH /api/v2/reels/:id/endorse`: 400/404/409, insert signature → `$inc` | `feat(hw1-server): add idempotent endorse with atomic $inc and 409 guard` |
| T-07 | Case timeline | `GET /api/v2/case/timeline`, every event has sources | `feat(hw1-server): add sourced ban timeline endpoint` |
| T-08 | Seed + stress test | 8 simulated clips; script: 1×200 + 19×409; distinct: n×200 | `feat(hw1-server): add seed data and concurrent endorse stress script` |
| T-09 | Client scaffold | Vite React 19, `/api` proxy, design tokens, no horizontal scroll at 375px | `chore(hw1-client): scaffold Vite React 19 client with tokens and proxy` |
| T-10 | State architecture | Pure `appReducer`, Split Context, derived selector | `feat(hw1-client): add pure appReducer with split state and dispatch contexts` |
| T-11 | Data layer | `voterId`, `reelsApi`, `useReelsFeed` + `useCaseTimeline` with AbortController | `feat(hw1-client): add api layer and abortable data hooks` |
| T-12 | Telemetry HUD | Badge NOMINAL >= 59.4 / MARGINAL >= 55 / DESYNC, zone delta, GPU marquee | `feat(hw1-client): add recoil telemetry HUD and css marquee ticker` |
| T-13 | Endorse button | In-flight lock, `aria-pressed`, 409 handling, live region | `feat(hw1-client): add endorse button with in-flight lock and 409 handling` |
| T-14 | Reels feed | 100dvh scroll-snap, IntersectionObserver 0.75, `play().catch()`, cleanup | `feat(hw1-client): add 100dvh scroll-snap reels feed with viewport autoplay` |
| T-15 | App shell | Derived FilterBar, dispatch-only ThemeToggle, CaseTimeline, skip link | `feat(hw1-client): add filter bar, theme toggle and case timeline shell` |
| T-16 | Audit & docs | `AI_FAILURE_AUDIT.md`, `README.md` with verification steps | `docs(hw1): add ai failure audit and verification readme` |