# TASK_DECOMPOSITION — Exercise 1 (1.1 + 1.2)

| Task | Description | Commit |
|---|---|---|
| T-01 | Scaffold Express 5 + TypeScript strict + Vitest | 1 |
| T-02 | Governance docs (AGENTS.md, project-rules.md, audit) | 2 |
| T-03 | Zod-validated server env | 3 |
| T-04 | App factory + JSON error handler | 4 |
| T-05 | Firebase Bearer middleware | 5 |
| T-06 | Magic-byte detector + sign schema | 6 |
| T-07 | R2 presigner | 7 |
| T-08 | POST /api/v2/media/sign | 8 |
| T-09 | Post model + repository | 9 |
| T-10 | Posts API with ownership checks | 10 |
| T-11 | Multer avatar proxy | 11 |
| T-12 | Server wiring (Atlas, Firebase Admin, R2) | 12 |
| T-13 | End-to-end demo script | 13 |
| T-14 | Architecture notes | 14 |

## Run
cp .env.example .env   # fill in real values
npm install && npm run dev
npm run demo -- ./some-image.png

## Quality gates
npm run typecheck && npm run lint && npm test && npm run build