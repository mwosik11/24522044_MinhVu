# project-rules.md — Exercise 3 Verification Workflow

Machine-readable stack, commands and forbidden patterns live in AGENTS.md.
This file defines HOW the developer works with AI assistants and CI.

## 1. No one-shot prompting
Never paste a whole exercise or slide into an AI assistant.
Every prompt targets ONE task from TASK_DECOMPOSITION.md.

## 2. Contract-first, 4-stage loop
1. Slice: pick one task (e.g. T-06 streak calculator)
2. Contract: write the Zod schema, the types and a failing test first
3. Generate: prompt AI for that single unit, with AGENTS.md in context
4. Verify: `npm run typecheck && npm run lint && npm test` — then commit

## 3. Bug-first fixes
- Reproduce the bug in a test named `regression: …` and watch it fail
- Only then change the code; the test and the fix ship in one commit
- An E2E regression spec is added when the bug is visible to users

## 4. Verification before acceptance
- AI output is a draft until every local gate passes
- Mutation check for important tests: break the code on purpose and
  confirm the test turns red, then restore it
- Read every line of `git diff --staged` before committing
- Run `npm audit` after adding a dependency suggested by AI

## 5. CI is the source of truth
- Push only when `npm run ci` is green locally
- A red `Ex3 CI` run is fixed in the code, never by skipping a gate
- The workflow file changes only with an explicit reason in the commit body

## 6. Atomic commits
One task = one commit, Conventional Commits format.

## 7. Audit every AI failure
Hallucinated APIs, outdated templates, flaky tests or insecure code go into
AI_FAILURE_AUDIT.md (date, prompt, faulty output, root cause, verified fix, commit).

## 8. Security
- Never paste real secrets, `.env` contents or API keys into an AI prompt
- This app has no secrets; if one is ever needed it goes into GitHub
  Actions secrets, never into the repository