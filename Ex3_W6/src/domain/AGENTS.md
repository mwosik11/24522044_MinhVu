# AGENTS.md — src/domain

Overrides the root `AGENTS.md` for files in this folder.

- Pure TypeScript only. Do not import React, the DOM, `fetch` or any browser API.
- Functions are deterministic: no `Date.now()`, no `Math.random()`, no I/O.
- Inputs are `readonly`. Never mutate an argument — use `toSorted`, spread or
  `map` to build new values.
- Never assume the caller passes matches in chronological order. Sort by
  `kickoff` (then `id`) inside the function that needs order.
- Schemas (`match.ts`) are the single source of truth for types: export the
  schema and its `z.infer` type side by side.
- Every exported function has unit tests in `tests/domain/`, including empty
  input and boundary cases.