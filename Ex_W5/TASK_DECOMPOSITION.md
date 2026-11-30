# TASK_DECOMPOSITION.md — Lab 5 WBS

| #    | Sub-task                                                              | Exercise      | Verification                                          | Commit |
|------|-----------------------------------------------------------------------|---------------|-------------------------------------------------------|--------|
| T-01 | Governance: rules, WBS, .gitignore                                    | Setup         | Files exist                                           | 1  |
| T-02 | Scaffold Vite React 19 + design tokens                                | Setup         | `npm run dev` renders the page                        | 2  |
| T-03 | Pure `appReducer` + Split Context                                     | Ex 0.1        | Reducer has no side effects                           | 3  |
| T-04 | Dispatch-only ThemeToggle + `dataset.theme` sync                      | Ex 0.1        | `<html data-theme>` changes on click                  | 4  |
| T-05 | Derived pagination + filter + container queries                       | Ex 0.2        | No useEffect in EvidenceGrid                          | 5  |
| T-06 | Sprint 1 shell (TabNav + EvidenceGrid)                                | Sprint 1      | Profiler: ThemeToggle does not render on page change  | 6  |
| T-07 | Scaffold Express 5 + env-based Mongoose 8 connection                  | Setup server  | `GET /api/health` → `{ ok: true }`                    | 7  |
| T-08 | EvidenceReel schema + `$inc` PATCH + seed                             | Ex 1.2        | 20 parallel requests → +20                            | 8  |
| T-09 | ReelFeed state machine + ReelCard IntersectionObserver + marquee      | Ex 1.1        | Off-screen reel pauses                                | 9  |
| T-10 | Optimistic Endorse button + Reels tab                                 | Sprint 2      | Rapid clicks, count matches DB                        | 10 |
| T-11 | Message schema + routes + verifyFirebaseToken                         | Ex 2.2        | POST without token → 401                              | 11 |
| T-12 | Change Stream → Pusher with auto-reconnect                            | Ex 2.2        | Insert via Atlas UI → event in Pusher Debug Console   | 12 |
| T-13 | Firebase v10 modular + useAuthSync + AuthButton                       | Ex 2.1        | Google sign-in works                                  | 13 |
| T-14 | Leak-free useRealtimeRoom + useRoomHistory                            | Ex 2.1        | DevTools WS: 1 socket across 20 messages              | 14 |
| T-15 | ChatWorkspace (@container 600px, aria-live)                           | Sprint 3      | 375px viewport shows the drawer toggle                | 15 |
| T-16 | WebMCP read-only `searchEvidenceClips`                                | Ex 3.1        | Tool unregistered on unmount                          | 16 |
| T-17 | Consent dialog + `sendSupportMessage` + llms.txt/robots.txt           | Ex 3.2        | Agent call → consent dialog appears                   | 17 |
| T-18 | README exercise map + AI_FAILURE_AUDIT                                | Docs          | —                                                     | 18 |
| T-19 | Dev-only WebMCP mock to test tools without browser support            | Ex 3.1 + 3.2  | `__webmcp.call()` + consent dialog                    | 19 |
| T-20 | Translate all code and documentation to English                       | Maintenance   | No Vietnamese characters left in the repo             | 20 |

> Rule: each AI prompt covers exactly one row of this table.