# AI_FAILURE_AUDIT.md — Exercise 1

Real failures encountered while building Exercise 1 with an AI assistant (Claude).
Prompts were written in Vietnamese; they are quoted here in English translation.
Each entry follows the mandatory 4-part post-mortem.

| # | Area | Detected by | Fixed in |
|---|---|---|---|
| 01 | Dependency security (Mongoose 8) | `npm audit` | `e4e2d11` |
| 02 | Module system (`"type"` duplicated) | Manual review of package.json | `e4e2d11` |
| 03 | Toolchain (linter + TypeScript version) | Slide cross-check, peer dependency check | `e4e2d11` |
| 04 | R2 presigned URL style | Vitest unit test | `79eba4d` |
| 05 | Repository topology (`git init`, ignore order) | VS Code showing 10,000+ changes | `e4e2d11` |
| 06 | Firebase sign-in prerequisite | Demo script, step 0 | Firebase Console config |

---

## #01 — AI followed the slide and pinned a critically vulnerable Mongoose 8
- **Date:** 2026-12-13
- **(1) Prompt issued:** "Done, continue with Ex1." (Ex1 = Exercise 1.1 + 1.2, whose slide contract says "Mongoose 8")
- **(2) Faulty AI output:**
  ```bash
  npm i express@5 mongoose@8 multer@2 ...
  ```
  `npm audit` → `mongodb 3.3.3 - 7.9.0-dev` — **2 critical** (GHSA-qmhq-mh7j-xr7c,
  GHSA-77w5-j825-v4qm, GHSA-c5cf-gf4q-92vj), "fix available via mongoose@9.13.4 (breaking change)".
- **(3) Architectural root cause:** The AI treated the slide's version label as a hard
  requirement and did not check the dependency tree. Every Mongoose 8.x release pins the
  MongoDB driver 6.x line, which has no patched release; the fix only ships with the
  driver bundled in Mongoose >= 9.11.5. A version number in a slide is a snapshot, not a
  security guarantee.
- **(4) Verified manual fix:** Installed `mongoose@9` (9.13.4, driver 7.9.1). The APIs
  used (`Schema`, `model`, `find().sort().limit().lean()`, `create`, `timestamps`) are
  unchanged. Deviation documented in ARCHITECTURE.md.
  Commit `e4e2d11` · evidence: `npm audit` → `found 0 vulnerabilities`;
  test `Post model › declares a descending createdAt index for the newest-first feed`.

## #02 — `npm init -y` + hand-written fields produced a duplicate `"type"` key
- **Date:** 2026-12-13
- **(1) Prompt issued:** "Step 1: package.json has a duplicated type, how do I fix it?"
  (after following the AI's instruction: run `npm init -y`, then add `"type": "module"`)
- **(2) Faulty AI output:** The instruction told the developer to add
  `"type": "module"` but not to remove anything else. npm 10+ already writes
  `"type": "commonjs"`, so the file contained both:
  ```json
  "type": "module",
  ...
  "type": "commonjs",
  ```
- **(3) Architectural root cause:** The AI's mental model of `npm init -y` was outdated
  (older npm versions did not emit `type`). In JSON the **last** duplicate key wins, so Node
  would have run the project as CommonJS and the ESM entry (`import`, top-level `await`
  in `src/server.ts`) would fail at runtime — while the editor only shows a warning.
- **(4) Verified manual fix:** Removed `"type": "commonjs"`, kept a single
  `"type": "module"`. Commit `e4e2d11` · evidence:
  `node -p "require('./package.json').type"` → `module`; `npm run build && npm start`
  boots with top-level `await mongoose.connect(...)`.

## #03 — Linter chosen against the slide, then a TypeScript version ESLint cannot parse
- **Date:** 2026-12-13
- **(1) Prompt issued:** "In the first setup step we are using Oxlint, not ESLint?" →
  "Use ESLint."
- **(2) Faulty AI output:**
  - Scaffold installed `oxlint` with `"lint": "oxlint"`, although Exercise 3.1 and
    Homework 3 explicitly require **ESLint** in the CI gate.
  - `npm i -D typescript` installed **TypeScript 7.0.2**, while `typescript-eslint` 8.x
    declares `peer typescript >=4.8.4 <6.1.0`; `eslint-plugin-jsx-a11y` declares
    `peer eslint ^9` (no ESLint 10 support).
- **(3) Architectural root cause:** The AI copied the default of the newest scaffolding
  tool instead of the course contract, and installed "latest" for every package without
  checking peer-dependency ranges. The newest compiler is not compatible with the
  linting ecosystem yet.
- **(4) Verified manual fix:** Replaced Oxlint with ESLint 9 flat config +
  typescript-eslint (type-aware `no-floating-promises`, `no-misused-promises`), pinned
  `typescript@~6.0.3`, added `vitest.config.ts` to `tsconfig.json` `include` so the
  project service can type-check it. Commit `e4e2d11` · evidence: `npm run lint` clean;
  a planted un-awaited `PostModel.create(...)` inside a route is reported by
  `@typescript-eslint/no-floating-promises`.

## #04 — R2 presigner generated virtual-hosted URLs instead of path-style
- **Date:** 2026-12-13
- **(1) Prompt issued:** Task T-07 — "R2 presigner bound to content-type and length"
  (Exercise 1.1: short-lived presigned PUT to Cloudflare R2).
- **(2) Faulty AI output:** First version of `createR2Storage` without `forcePathStyle`:
  ```ts
  new S3Client({ region: 'auto', endpoint: `https://${accountId}.r2.cloudflarestorage.com`, ... })
  ```
  Test result:
  ```
  AssertionError: expected 'lab6-evidence.test-account.r2.cloudfl…'
                  to be 'test-account.r2.cloudflarestorage.com'
  ```
- **(3) Architectural root cause:** AWS SDK v3 defaults to virtual-hosted addressing
  (`<bucket>.<endpoint>`). With a custom R2 endpoint this adds a per-bucket DNS name
  and TLS certificate dependency that breaks as soon as a bucket name contains a dot,
  and it no longer matches the documented R2 S3 endpoint format.
- **(4) Verified manual fix:** Added `forcePathStyle: true`, and also
  `requestChecksumCalculation/responseChecksumValidation: 'WHEN_REQUIRED'` so presigned
  PUTs carry no CRC32 checksum the browser cannot compute. Commit `79eba4d` ·
  test `createR2Storage.signUpload › creates a short-lived URL bound to content-type and
  content-length` (asserts host, path, `X-Amz-Expires`, signed headers
  `content-length;content-type;host`, no `x-amz-checksum-crc32`).

## #05 — AI assumed one repository per exercise and installed before ignoring
- **Date:** 2026-12-13
- **(1) Prompt issued:** "The parent folder that holds the exercise folders suddenly
  shows up in source control with 10,000 changes — what is wrong?"
- **(2) Faulty AI output:** Earlier instructions said to run `git init` inside each
  exercise folder and listed `npm i ...` before creating `.gitignore`. Result:
  `Ex1_W6/node_modules` (10,375 files) untracked inside the real course repository
  `Practical_Web` (324 commits, remote `origin/main`).
- **(3) Architectural root cause:** The AI never inspected the existing repository
  layout. A nested `git init` would have turned `Ex1_W6` into an embedded repository
  (pushed to GitHub as an empty gitlink), and installing dependencies before the ignore
  rules exist exposes `node_modules` to `git add .`.
- **(4) Verified manual fix:** No nested repository; `.gitignore` created first
  (`node_modules/`, `.env*`, service-account JSON). Commit `e4e2d11` · evidence:
  `git rev-parse --show-toplevel` → `Practical_Web`; `git status --porcelain -uall -- .`
  lists no `node_modules` entries; `git check-ignore -v .env` → `.gitignore:8`.

## #06 — Demo script assumed the Email/Password provider was enabled
- **Date:** 2026-12-13
- **(1) Prompt issued:** "Check what this error is" (output of `npm run demo`).
- **(2) Faulty AI output:** The demo signs in through
  `identitytoolkit.googleapis.com/v1/accounts:signInWithPassword`, but the setup guide
  never listed enabling that provider. Firebase answered:
  ```
  HTTP 400: {"error":{"code":400,"message":"PASSWORD_LOGIN_DISABLED"}}
  ```
- **(3) Architectural root cause:** The Firebase project (`ex-w5-lab5`) was created in
  Lab 5 with Google sign-in only. The AI reused the project without checking which
  sign-in providers were enabled — an environment prerequisite, not a code bug.
- **(4) Verified manual fix:** Enabled Authentication → Sign-in method → Email/Password
  and created a dedicated demo user (separate from the Google accounts). No code change.
  Evidence: `npm run demo` → `✔ ID token received`, then guard checks
  `✔ sign without token: 401`, `✔ sign a 6MB file: 400`, `✔ sign an executable: 400`.
