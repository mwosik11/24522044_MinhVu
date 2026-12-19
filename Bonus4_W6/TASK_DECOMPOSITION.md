# Task decomposition — Bonus Homework 4 (Slide 39)

"Advanced A4 Security, Magic-Byte Sniffing & INP Hardening" — closing the gap between a working student app and an enterprise-ready release.

| ID | Requirement (slide 39) | Implementation | Verification |
|----|------------------------|----------------|--------------|
| T1 | Magic-byte sniffing of upload buffers (JPEG `FF D8 FF`, PNG `89 50 4E 47`) | `server/src/security/magicBytes.ts` (+ WebP, dimensions, polyglot / truncation / executable checks) | 19 unit tests |
| T2 | Reject spoofable client `file.mimetype` | `routes/evidence.ts`: sniffed type is authoritative; declared type & extension must agree → else 415; lint ban on `.mimetype` | app tests + E2E (UI and direct request) |
| T3 | Strict Content-Security-Policy | `security/headers.ts` (helmet 9, `'self'` only, `object-src 'none'`, `frame-ancestors 'none'`); sandbox CSP for uploaded files | header tests; E2E: injected inline script does not run, zero CSP console errors |
| T4 | HSTS preload | `max-age=63072000; includeSubDomains; preload` | header tests + E2E |
| T5 | `X-Content-Type-Options: nosniff` | helmet + on served uploads | tests |
| T6 | Granular CORS allowlist | `security/cors.ts`: exact origins from `CLIENT_ORIGINS`, GET/POST, no credentials; 403 for foreign-origin writes | CORS tests + E2E |
| T7 | Token-streaming INP batching (rAF / startTransition, no micro-setStates) | `client/src/lib/tokenBatcher.ts`, `hooks/useTokenStream.ts`, SSE parser `lib/sse.ts`, server SSE `/api/v1/ai/summary`; naive mode kept for comparison | unit: 120 tokens → < 20 renders; E2E: worst interaction < 200 ms at 4× CPU throttle |
| T8 | 44×44 CSS px targets | `--target: 44px` on all controls | E2E bounding-box scan |
| T9 | Contrast ≥ 4.5:1 across the dark theme | tokens in `index.css` | `contrast.test.ts` parses the real CSS (16 pairs) |
| T10 | Prominent focus-visible rings | 3 px `--focus` outline, offset 3 px | E2E computed style; contrast ≥ 3:1 |
| T11 | No keyboard traps | skip link, native `<dialog>` with Esc + focus return | component test + E2E Tab cycle & dialog |
| T12 | Audit / evidence | axe WCAG 2.2 AA (3 states), bundle budget, CI workflow | `npm run e2e`, `npm run budget`, `.github/workflows/bonus4-w6-ci.yml` |