# AI_FAILURE_AUDIT — Bonus4_W6

Real failures hit while building this homework with AI assistance, plus the traps that were blocked up front. Each entry: what the AI produced, how it was caught, the grounded fix.

## A. Failures actually hit during the build

| ID | AI output | Detected by | Grounded fix | Fix commit |
|----|-----------|-------------|--------------|------------|
| F-01 | SSE reader written as `body.pipeThrough(new TextDecoderStream())` | `tsc -b`: `ReadableStream<Uint8Array<ArrayBufferLike>>` not assignable under TS 6 lib types | Manual `reader.read()` + `TextDecoder.decode(chunk, { stream: true })`, which also handles UTF-8 characters split across chunks (test "decodes multi-byte UTF-8 split…") | `ec98e94` |
| F-02 | Playwright `webServer.env` set `NODE_ENV: 'test'` "to avoid HSTS upgrade on localhost" | Build output warned "chunks larger than 500 kB": the env leaked into `vite build`, which shipped React's **development** bundle (522 kB vs 312 kB, 157 vs 92 kB gzip). E2E would have measured INP on the wrong build | Removed `NODE_ENV` from `webServer.env` (server defaults to `development`, which already omits `upgrade-insecure-requests`); added `npm run budget` (≤110 kB gzip) which fails on the leaked build (verified: 152 kB → exit 1) | `044cb4d` (config) + `4b5825d` (budget) |
| F-03 | Contrast test asserted the focus ring against the accent button fill (`--focus` on `--accent` = 1.30:1) | Vitest failure | The ring is drawn with `outline-offset: 3px`, i.e. on the page/card background, never on the fill; test pairs corrected to `bg`, `surface`, `surface-2` (all ≥ 3:1) and the reason documented in CSS | `0a98c0e` |
| F-04 | Test helper typed `Uint8Array \| string` passed to `new File([...])` | `tsc -b` (build step): `Uint8Array<ArrayBufferLike>` is not a `BlobPart` in TS 6 | Typed as `Uint8Array<ArrayBuffer>` | `ec98e94` |
| F-05 | Contrast test read `src/index.css` via `path.resolve()` (cwd-relative) | Running Vitest from `tests/` → `ENOENT …/tests/src/index.css` | Resolve from `import.meta.url`; file pinned to `@vitest-environment node` because jsdom turns `import.meta.url` into a non-`file:` URL ("The URL must be of scheme file") | `0a98c0e` |
| F-06 | `tsconfig.app.json` / `tsconfig.test.json` listed `"lib": ["ES2023", "DOM", "DOM.Iterable"]` (copied from older Vite templates) | VS Code marked both files red on the student's Mac although `tsc -b` passed: the editor ran a different TypeScript than the project's 6.0.3 | Since TS 6 the `DOM` lib already contains the iterable declarations, so `DOM.Iterable` was dropped (`tsc -b` + 37 tests still green); VS Code switched to "Use Workspace Version" | `b2af846` |
| F-07 | INP E2E asserted `updates < tokens / 2`, i.e. a fixed number of tokens per frame | Passed in the sandbox (121 → 53) but failed on the student's MacBook (121 → 61, limit 60.5): tokens per frame depend on CPU speed and display refresh rate, not on the code | The test now counts real animation frames during the stream and asserts the actual contract: renders ≤ frames + 1 and renders < tokens (naive mode fails the latter) | `11b5cbf` |

## B. Typical AI hallucinations blocked by design (not shipped)

| ID | Hallucination | Why wrong | Guard |
|----|---------------|-----------|-------|
| H-01 | `fileFilter: (req, file, cb) => cb(null, file.mimetype.startsWith('image/'))` | `mimetype` comes from the client's multipart header; `evil.html` sent as `image/png` passes | ESLint bans `.mimetype` reads; sniffing in `magicBytes.ts`; E2E direct-request test |
| H-02 | Checking only the first 3–4 bytes | A valid PNG header + appended ZIP/HTML (polyglot) passes | Full chunk walk to `IEND`, JPEG `EOI` at end, RIFF size check, dangerous-marker scan |
| H-03 | `app.use(cors())` | Reflects `*` — any site can read the API | Lint ban on bare `cors()`; exact allowlist; 403 for foreign writes |
| H-04 | "Fix" CSP errors by adding `'unsafe-inline'` or using `style={{…}}` | Re-opens XSS | No inline styles (lint rule), CSP test asserts no `unsafe-inline` |
| H-05 | `setText(t => t + token)` per SSE message | 1 render per token → long tasks → poor INP | `TokenBatcher` + `startTransition`; naive mode kept only as a measured baseline |
| H-06 | Express 4 wildcard `app.get('*', …)` for SPA fallback | Express 5 / path-to-regexp v8 rejects bare `*` | `/{*splat}` + test for SPA fallback |
| H-07 | `outline: none` on buttons for a "clean dark look" | Removes the only focus indicator (WCAG 2.4.7) | Global `:focus-visible` ring + E2E computed-style check |

## Verification snapshot
- server: typecheck ✓ · lint ✓ · Vitest 43/43 ✓ · build ✓
- client: typecheck ✓ · lint ✓ · Vitest 37/37 ✓ · build ✓ · budget 92.5 kB gzip ✓
- E2E (Playwright + axe, built client on the real server): 13/13 ✓ — axe WCAG 2.2 AA 0 violations in 3 states; worst interaction while streaming < 200 ms at 4× CPU throttle