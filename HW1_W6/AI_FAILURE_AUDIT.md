# AI_FAILURE_AUDIT.md — HW1_W6

Real defects that AI-generated code introduced while building this homework, each caught by an
automated gate (lint, unit test, browser E2E) before it was committed.
Format per entry: **(1) prompt → (2) faulty output → (3) root cause → (4) verified fix**.

> Before submitting, add the commit hash of each fix (`git log --oneline`) in the "Fix commit" line,
> and append any further AI mistakes you catch yourself.

---

## F-01 · Infinite refetch loop in `useSocialFeed` (memory exhaustion)
1. **Prompt:** "Write a `useSocialFeed(load)` hook that loads posts with AbortController and allows reload."
2. **Faulty output:**
   ```ts
   useEffect(() => {
     const controller = new AbortController();
     load(controller.signal).then(...);
     return () => controller.abort();
   }, [load, reloadTick]);
   ```
3. **Root cause:** `load` is a function prop. Any caller passing an inline arrow
   (`useSocialFeed(async () => [])`) creates a new reference every render → effect re-runs →
   dispatch → re-render → new reference… The Vitest worker was killed (SIGKILL, out of memory).
   The model treated "dependency array honesty" mechanically without considering referential identity.
4. **Fix:** read the loader through `useEffectEvent` so it is always the latest function but not a
   dependency; the effect depends only on `[reloadTick]`.
   Regression test: `tests/useSocialFeed.test.tsx › loads the feed once…` asserts `load` is called once.
   Fix commit: `________`

## F-02 · Synchronous `setState` inside an effect for the image preview
1. **Prompt:** "Show a preview of the selected image and revoke the object URL to avoid leaks."
2. **Faulty output:**
   ```ts
   useEffect(() => {
     const url = URL.createObjectURL(selected.file);
     setPreviewUrl(url);                // render → effect → render cascade
     return () => { URL.revokeObjectURL(url); setPreviewUrl(null); };
   }, [selected]);
   ```
3. **Root cause:** the model reached for the "derive in an effect" pattern that Lab 3–5 forbid; it
   causes an extra render on every selection. Caught by `eslint-plugin-react-hooks` v7
   (`react-hooks/set-state-in-effect`).
4. **Fix:** create the URL in the `onChange` handler and store it with the selection; the effect only
   revokes it in its cleanup (no state update). Fix commit: `________`

## F-03 · Disabled "next" button drops keyboard focus out of the story dialog
1. **Prompt:** "Add Prev/Next buttons to the story viewer, disabled at the ends, plus arrow-key navigation."
2. **Faulty output:** `<button disabled={!hasNext}>Sau →</button>` with the `keydown` listener on `<dialog>`.
3. **Root cause:** when the focused button becomes `disabled`, the browser moves focus to `<body>`;
   key events then no longer reach the dialog, so arrow keys stop working (WCAG 2.1.1 Keyboard).
   The model applied "disable unavailable actions" without modelling focus.
   Caught by `tests/StoriesStrip.test.tsx` (ArrowLeft had no effect).
4. **Fix:** `aria-disabled={!hasNext}` + guarded `onClick`; focus stays on the button and the state is
   still announced. Fix commit: `________`

## F-04 · Focus returned to the wrong element after closing the dialog
1. **Prompt:** "Return focus to the story thumbnail when the viewer closes."
2. **Faulty output:** focus was restored to the trigger of the *currently displayed* story
   (`triggerRefs.get(stories[openIndex]._id).focus()`).
3. **Root cause:** after paging with "Sau →" the open index no longer matches the button the user
   pressed; WCAG 2.4.3 expects focus to go back to the invoking control. Found by the Playwright run
   (focus landed on a different thumbnail).
4. **Fix:** remember the opener element (`openerRef = e.currentTarget`) when opening and focus it on close.
   Regression test: `StoriesStrip focus management › returns focus to the opener…`. Fix commit: `________`

## F-05 · Test setup assumed jsdom has no `URL.createObjectURL`
1. **Prompt:** "Polyfill browser APIs missing in jsdom for the tests."
2. **Faulty output:** `if (!URL.createObjectURL) Object.assign(URL, { createObjectURL: vi.fn(), … })`
3. **Root cause:** recent jsdom versions already implement it, so the spy was never installed and the
   assertion `expect(URL.revokeObjectURL).toHaveBeenCalled()` crashed ("not a spy"). The model relied
   on outdated knowledge of the test environment.
4. **Fix:** always replace both functions with spies in `tests/setup.ts`. Fix commit: `________`


## F-06 · Revocation check made every real request fail with 401
1. **Prompt:** "Verify Firebase ID tokens on the server with firebase-admin, using only the project id."
2. **Faulty output:** `await auth.verifyIdToken(idToken, true);`
3. **Root cause:** `checkRevoked = true` makes firebase-admin call `getUser()`, which needs
   service-account credentials. The app is initialised with `{ projectId }` only, so every real token
   would be rejected and the API would answer 401 to signed-in users. Unit tests did not catch it
   because they inject a fake verifier; it was found by reading the firebase-admin source
   (`base-auth.js › verifyDecodedJWTNotRevokedOrDisabled`) before the first live run.
4. **Fix:** call `verifyIdToken(idToken)` (signature, audience, issuer and expiry are still checked).
   Regression test: `server/tests/firebaseAdmin.test.ts` fails on the old call and passes on the fix.
   Fix commit: `________`
---

## Patterns from the Lab 6 slides that the AI was explicitly prevented from generating
These are enforced by ESLint rules / tests in this repo, so a regression fails CI:
| Hallucination | Guard |
| --- | --- |
| `gridfs-stream` / `multer-gridfs-storage` | `no-restricted-imports` (server) |
| `ReactDOM.render`, Node `form-data`, Firebase v8 `firebase` root import | `no-restricted-imports` (client) |
| `*.herokuapp.com` URLs, `dangerouslySetInnerHTML`, `<center>` | `no-restricted-syntax` (client) + `check:bundle` |
| `fetch` mocks without `ok`/`status` | `tests/network.test.ts` uses real `Response` objects with 400/502 |