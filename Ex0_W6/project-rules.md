# project-rules.md — Exercise 0 AI Workflow Rules

Machine-readable stack and forbidden patterns live in AGENTS.md.
This file defines HOW the developer works with AI assistants.

## 1. No one-shot prompting
Never paste a whole exercise or slide into an AI assistant.
Every prompt targets ONE task from TASK_DECOMPOSITION.md.

## 2. Contract-first, 4-stage loop
1. Slice: pick one task (e.g. T-08 feed reducer)
2. Contract: write the types / Zod schema first
3. Generate: prompt AI for that single unit, with AGENTS.md in context
4. Verify: typecheck, lint, test, DevTools check — then commit

## 3. Verification before acceptance
- AI output is a draft until `npm run typecheck && npm test` pass
- Every bug fix ships with a test that reproduces the bug
- Read every line of the diff (`git diff --staged`) before committing

## 4. Atomic commits
- One task = one commit, Conventional Commits format
- Never mix unrelated files in one commit

## 5. Audit every AI failure
Any hallucinated API, deprecated pattern or broken code goes into
AI_FAILURE_AUDIT.md (prompt, faulty output, root cause, verified fix).

## 6. Security
- Never paste real secrets or .env contents into an AI prompt
- Only VITE_* public keys may reach the client bundle