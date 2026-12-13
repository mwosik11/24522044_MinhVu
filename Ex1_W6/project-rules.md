# project-rules.md — Exercise 1 AI Workflow Rules

Machine-readable stack and forbidden patterns live in AGENTS.md.
This file defines HOW the developer works with AI assistants.

## 1. No one-shot prompting
Never paste a whole exercise or slide into an AI assistant.
Every prompt targets ONE task from TASK_DECOMPOSITION.md.

## 2. Contract-first, 4-stage loop
1. Slice: pick one task (e.g. T-08 sign route)
2. Contract: write the types / Zod schema / failing test first
3. Generate: prompt AI for that single unit, with AGENTS.md in context
4. Verify: typecheck, lint, test — then commit

## 3. Verification before acceptance
- AI output is a draft until `npm run typecheck && npm test` pass
- Every security rule (401, 400, ownership) has a test that proves it
- Run `npm audit` after adding a dependency suggested by AI
- Read every line of `git diff --staged` before committing

## 4. Atomic commits
One task = one commit, Conventional Commits format.

## 5. Audit every AI failure
Hallucinated APIs, deprecated packages or insecure code go into
AI_FAILURE_AUDIT.md (prompt, faulty output, root cause, verified fix).

## 6. Security
- Never paste real secrets, `.env` contents or service-account JSON into an AI prompt
- Storage and Firebase Admin credentials live only in the server `.env`