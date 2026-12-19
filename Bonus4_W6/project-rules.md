# Project rules — Bonus4_W6 (Security, Magic-Byte Sniffing & INP Hardening)

Rules every human or AI contributor must follow. Each rule names the check that enforces it.

## Backend (server/)
| # | Rule | Enforced by |
|---|------|-------------|
| B1 | Never trust `file.mimetype`, the file name or the extension. The file type is decided **only** by `sniffImage()` reading the buffer's signature (JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, WebP `RIFF….WEBP`). | ESLint `no-restricted-syntax` bans `.mimetype` outside `routes/evidence.ts`; `tests/magicBytes.test.ts`, `tests/app.test.ts` |
| B2 | A declared type or extension that disagrees with the sniffed type is rejected (415), never "corrected". | `app.test.ts` › spoof cases |
| B3 | Reject polyglots: bytes after PNG `IEND` / JPEG `EOI`, RIFF size ≠ file size, embedded `MZ`/ELF/`%PDF`/`PK`/script/HTML markers. | `magicBytes.test.ts` |
| B4 | Uploads use `multer.memoryStorage()` with `fileSize` 5 MB, 1 file, ≤2 fields; nothing touches disk before validation. No `gridfs-stream`, no `body-parser`. | ESLint `no-restricted-imports`; 413 test |
| B5 | Every response carries the strict header set: CSP without `unsafe-inline`/`unsafe-eval`, HSTS `max-age=63072000; includeSubDomains; preload`, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, COOP/CORP `same-origin`, Permissions-Policy. `X-Powered-By` is off. | `app.test.ts` › headers; `e2e/security.spec.ts` |
| B6 | Uploaded files are re-served with the **sniffed** type, `Content-Disposition: inline`, and `CSP: default-src 'none'; sandbox` so a disguised HTML file can never execute. | `app.test.ts` › serving |
| B7 | CORS is an exact-origin allowlist from `CLIENT_ORIGINS` (no `*`, no regex, no credentials). Bare `cors()` is banned. State-changing requests from a foreign `Origin` get 403. | ESLint rule; CORS tests; E2E |
| B8 | Config is parsed by Zod at start-up; bad config fails fast. Errors never leak stack traces. | `config/env.ts`; error-handler test |

## Frontend (client/)
| # | Rule | Enforced by |
|---|------|-------------|
| F1 | Streamed tokens are **never** `setState`-ed one by one. They go through `TokenBatcher` (one flush per `requestAnimationFrame`) and are committed inside `startTransition`. | `tokenBatcher.test.ts`, `components.test.tsx` (updates ≪ tokens), `e2e/inp.spec.ts` (worst interaction < 200 ms at 4× CPU throttle) |
| F2 | The streaming text is not an `aria-live` region; only start/finish status is announced (`role="status"`). | component test |
| F3 | Every interactive target ≥ 44×44 CSS px (WCAG 2.5.8 + EAA). | `e2e/a11y.spec.ts` target-size scan |
| F4 | Text contrast ≥ 4.5:1, focus ring / control borders ≥ 3:1, for every token pair in `src/index.css`. | `tests/contrast.test.ts` parses the real CSS |
| F5 | Visible `:focus-visible` ring (3 px solid, offset 3 px). No keyboard traps: native `<dialog>` (Esc closes, focus returns to the opener), skip link to `<main>`. | `e2e/a11y.spec.ts` |
| F6 | CSP-compatible React: no `style={…}` attribute, no `dangerouslySetInnerHTML`, no `eval`/`new Function`, no inline scripts in `index.html`. | ESLint `no-restricted-syntax`; E2E "no CSP violations" |
| F7 | The client signature pre-check is UX only — the server stays the authority. | E2E: direct request bypassing the UI still gets 415 |
| F8 | Shipped JS ≤ 110 kB gzip. | `npm run budget` |
| F9 | React 19 `createRoot`, native `fetch` + `FormData`, Zod-validated responses. | typecheck; `api.ts` |