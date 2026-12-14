# AGENTS.md — HW1_W6 Media Social Platform

Repository-level contract for coding agents (AAIF AGENTS.md format). It applies to this folder only;
other folders of `Practical_Web` have their own rules.

## Project layout
| Path | What it is |
| --- | --- |
| `server/` | Express 5 + Mongoose 8 API: `POST /api/v2/media/sign`, `GET/POST /api/v2/posts` |
| `client/` | React 19 + Vite + TS strict SPA: stories, upload form, evidence feed |
| `project-rules.md` | Stack, forbidden patterns, required patterns |
| `TASK_DECOMPOSITION.md` | Work breakdown mapped to commits |
| `AI_FAILURE_AUDIT.md` | Audited AI mistakes and their fixes |

## Setup
```bash
cd server && npm ci && cp .env.example .env    # fill in values
cd client && npm ci && cp .env.example .env.local
```
Node.js ≥ 22 (24 LTS recommended).

## Commands
| Purpose | server/ | client/ |
| --- | --- | --- |
| Dev | `npm run dev` | `npm run dev` |
| Type check | `npm run typecheck` | `npm run typecheck` |
| Lint (0 warnings) | `npm run lint` | `npm run lint` |
| Unit tests | `npm test` | `npm test` |
| Build | `npm run build` | `npm run build && npm run check:bundle` |

All of them must pass before a change is proposed.

## Boundaries for agents
- Never read, print or commit `.env` / `.env.local`. Only edit the `.env.example` templates.
- Never add a dependency without stating why in the PR description.
- Never route image bytes through the API (no Multer upload of the media, no GridFS).
- Do not weaken a test to make it pass; fix the code or explain why the test is wrong.
- Do not touch folders outside `HW1_W6/`.

## Code style
- TypeScript strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
- Type-only imports use `import type`. Server logs go to `console.info/warn/error` only.
- UI text is Vietnamese; identifiers and comments are English.

## Pull request checklist
- [ ] typecheck, lint, tests green in both packages
- [ ] `npm run check:bundle` reports no secrets
- [ ] new behaviour has a test (bug fixes start with a failing test)
- [ ] any AI-generated mistake caught during the work is logged in `AI_FAILURE_AUDIT.md`