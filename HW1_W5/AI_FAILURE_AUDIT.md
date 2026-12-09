# AI_FAILURE_AUDIT.md — HW1 Telemetry Reels

> Each entry: prompt → AI-generated code → root cause → detection method → verified fix.
> The 3 entries below are REAL defects caught while testing AI-generated code. Add the ones you hit yourself (Copilot/ChatGPT/…) using the same template.

## Failure #01 — Empty `<video src="">` can re-request the page
- **Prompt:** "Render ReelCard with the video from `reel.videoUrl`."
- **AI code:** `<video src={reel.videoUrl} poster={reel.posterUrl} />`
- **Root cause:** When the data has no URL, React receives an empty string `""`; the browser may re-download the current page and React logs an error for every element.
- **Detection:** DevTools console (Playwright log) — 30 errors `An empty string ("") was passed to the src attribute`.
- **Verified fix:** `src={reel.videoUrl || undefined}` and `poster={reel.posterUrl || undefined}` → clean console.

## Failure #02 — Long hashtag pushes the theme button out of the sidebar
- **Prompt:** "Sidebar header with a title and a theme toggle, flex space-between."
- **AI code:** `.sidebar__header { display:flex; justify-content:space-between }` without `min-width:0`.
- **Root cause:** Flex items default to `min-width: auto`; `#JusticeForHimassTanVuu` has no spaces, so it cannot wrap → overflow clips the 44px button.
- **Detection:** 1366px screenshot — the theme button is half hidden at the sidebar edge.
- **Fix:** `hgroup { min-width: 0 }`, `h1 { overflow-wrap: anywhere }`, `.theme-toggle { flex-shrink: 0 }`.

## Failure #03 — Marquee spacing collapses
- **Prompt:** "Infinite telemetry ticker in pure CSS."
- **AI code:** `<span>{text}  •  </span>` inside `.ticker__track { display:inline-flex }`.
- **Root cause:** Trailing whitespace in a flex item is trimmed → the two copies run together (`DATA •fps`).
- **Detection:** Zoomed screenshot of the ticker line.
- **Fix:** Remove the trailing whitespace from the text and give each `span` `padding-right: 3rem`.

## Failure #04 — (fill in your own)
- **Prompt:**
- **AI code:**
- **Root cause:**
- **Detection:**
- **Fix:**

## Common Lab 5 hallucinations checklist (use when reviewing AI code)
- [ ] `useEffect` used for filtering/pagination instead of derived state
- [ ] `findById → doc.endorsements++ → save()` (race condition)
- [ ] `mongoose.connect(uri, { useNewUrlParser: true })` or `(err, doc) =>` callbacks
- [ ] `video.play()` without `.catch()` → Uncaught (in promise) NotAllowedError
- [ ] Importing `react-ticker` / `@material-ui/core`
- [ ] Hardcoded `MONGODB_URI` in source code