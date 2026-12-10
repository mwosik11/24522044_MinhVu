# AI_FAILURE_AUDIT.md — HW2 Agentic WebMCP Evidence Copilot

> Each entry: prompt → AI-generated code → root cause → detection method → verified fix.
> The entries below are REAL defects caught while building and testing AI-generated code. Add the ones you hit yourself.

## Failure #01 — Course contract uses WebMCP APIs that no longer exist
- **Prompt:** "Register queryEvidenceTelemetry with navigator.modelContext and unregister it on unmount; gate mutations with client.requestUserInteraction()."
- **AI code:** `navigator.modelContext.registerTool({ ..., parameters, readOnlyHint: true })`, cleanup `navigator.modelContext.unregisterTool(name)`, `import { client } from '@webmcp/runtime'`.
- **Root cause:** Training data / slides predate the spec changes: `unregisterTool()` removed (Chrome 148, replaced by an `AbortSignal`), `navigator.modelContext` replaced by `document.modelContext` (deprecated Chrome 150, removed 152), the field is `inputSchema` (not `parameters`), hints live in `annotations`, and the current spec defines no `requestUserInteraction`. `@webmcp/runtime` is not a real package.
- **Detection:** Chrome WebMCP changelog (developer.chrome.com/docs/ai/webmcp/updates) and the spec IDL; `npm i @webmcp/runtime` fails.
- **Fix:** `src/agent/modelContext.js` compat layer (`document.modelContext ?? navigator.modelContext`, `registerTool(tool, { signal })`, `controller.abort()` + `unregisterTool?.()` for legacy), `annotations: { readOnlyHint, consequentialHint, untrustedContentHint }`, and an on-page consent dialog behind `requestUserInteraction()`. Verified with a modern mock, a legacy mock and "no WebMCP" in Playwright.

## Failure #02 — Invisible characters written literally into a regex
- **Prompt:** "Strip zero-width and bidi-override characters from untrusted text."
- **AI code:** a regex whose character class contained the literal invisible characters instead of `\u200B`-style escapes.
- **Root cause:** The generator emitted the characters themselves. They are invisible in editors and in chat, get silently dropped when code is copy-pasted, and turn the class into a different (broken) set.
- **Detection:** ESLint `no-irregular-whitespace` (2 errors) → `od -c` showed raw bytes `342 200 213` (U+200B) in the file; a repo-wide `grep -P '[\x{200B}-\x{200F}...]'` found the same problem in the server copy and in a test.
- **Fix:** Build both character classes from char codes (`String.fromCharCode(0x200b)` …) so the source is pure ASCII and survives copy-paste; applied to client, server and the unit test → lint clean, 6/6 tests pass.

## Failure #03 — Progressive loading caused a 0.646 layout shift
- **Prompt:** "Show a loading message in each panel until its data arrives."
- **AI code:** every panel rendered its own short "Loading…" placeholder and expanded when its fetch resolved.
- **Root cause:** On mobile (single column) the reel list grew from one line to 8 items and pushed the whole workspace down; the insights panels then pushed the form and drafts again.
- **Detection:** Lighthouse (production build): Performance 76, CLS 0.646, culprit `section#workspace`.
- **Fix:** `ReadyGate` renders the workspace once reels + first insights are loaded; insights moved to global state and the previous reel stays visible (dimmed) while the next one loads. Result: CLS 0, Performance 99.

## Failure #04 — `node --test test/` does not run a directory on Node 22
- **Prompt:** "Add an npm test script for the test folder."
- **AI code:** `"test": "node --test test/"`
- **Root cause:** Node 22 treats the argument as a module path, not a directory → `Cannot find module '.../test'`.
- **Detection:** `npm test` → 1 failing pseudo-test with `MODULE_NOT_FOUND`.
- **Fix:** `"test": "node --test"` (auto-discovers `*.test.js`) → 6/6 pass.
