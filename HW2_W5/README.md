# HW2 — Agentic WebMCP Evidence & Chat Copilot

Lab 5 · UIT S3T. One app, two interfaces: humans review handcam evidence in the page, browser AI agents call three
WebMCP tools. Every write needs explicit human approval in an on-page dialog.

> Telemetry is **simulated lab data**. The ban comparison reports timing facts and footage quality only — never a verdict.
> Per the press sources, KRAFTON's finding (23 Sep 2026) was stream-sniping, which fps/recoil data does not address.

## WebMCP tools
| Tool | Annotations | Purpose |
|---|---|---|
| `queryEvidenceTelemetry` | `readOnlyHint: true` | fps stability (60fps ±1%), recoil vs zone baseline, desync; no `reelId` → list reels |
| `compareBanTimeline` | `readOnlyHint: true`, `untrustedContentHint: true` | ban-log milestones vs one clip's timing + 60fps quality |
| `draftCommunityAppeal` | `readOnlyHint: false`, `consequentialHint: true` | strict Zod input → sanitize → **consent dialog** → stage draft |

## Run locally
```bash
# MongoDB must be running (same as HW1)
cd server && cp .env.example .env && npm install && npm run seed && npm run dev   # http://localhost:4100
cd client && npm install && npm run dev                                          # http://localhost:5174
```

## Testing the agent interface
- **Any browser (dev shim):** open `http://localhost:5174/?webmcp=shim` → "Agent simulator" panel calls the tools exactly like an agent (`document.modelContext.executeTool`).
- **Real WebMCP:** Chrome with `chrome://flags/#enable-webmcp-testing` enabled + the "Model Context Tool Inspector" extension → open `http://localhost:5174` (no `?webmcp`) → the extension lists and runs the 3 tools.

## Verification
1. `cd server && npm test` → 6/6 pass.
2. Shim: "List reels" → 8 reels; "Telemetry (selected)" → the page switches to the same reel.
3. "Draft appeal (valid)" → dialog opens with focus on **Reject**; Reject or Esc → `Action canceled by user`, no new draft.
4. Approve → draft appears with the "AI agent" tag.
5. "Draft appeal (injection)" → dialog warns `override-instructions, consent-bypass, role-hijack, tool-invocation`; no `<script>` in the text.
6. "Draft appeal (invalid)" → `Invalid input — …`, no dialog.
7. `/llms.txt` and `/robots.txt` are served; Lighthouse on `npm run build && npm run preview` (port 4174) → all ≥ 95.
8. `git log -p | grep -i "mongodb+srv" | grep -v "<password>"` → no results.