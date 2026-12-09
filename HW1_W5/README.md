# HW1 — #JusticeForHimassTanVuu Telemetry Reels Platform

Lab 5 · UIT S3T. A reels-style handcam POV feed (100dvh, scroll-snap, viewport autoplay), a Recoil Telemetry HUD,
player / match-day filtering via derived state, and an idempotent community appeal (atomic `$inc` + HTTP 409).

> The fps/recoil numbers are **simulated data** for the lab. According to the press sources in the timeline, KRAFTON
> banned Himass and TanVuu (23 Sep 2026) for using external information / stream-sniping, not for recoil.

## Run locally
```bash
# 1) MongoDB: Atlas free tier, or Docker
docker run -d --name mongo-hw1 -p 27017:27017 mongo:8

# 2) Server
cd server
cp .env.example .env          # Windows: copy .env.example .env
npm install
npm run seed
npm run dev                   # http://localhost:4000/api/health

# 3) Client (second terminal)
cd client
npm install
npm run dev                   # http://localhost:5173
```

## API
| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/v2/reels?player=&stage=` | List clips (+ `endorsedByMe` when the `X-Voter-Id` header is sent) |
| PATCH | `/api/v2/reels/:id/endorse` | Sign the appeal. 200 first time · 409 already signed · 400 bad id/voter · 404 unknown clip |
| GET | `/api/v2/case/timeline` | Case milestones with sources |

## Verification
1. **Idempotency:** `node scripts/stress-endorse.mjs <reelId> 20` → `1×200, 19×409`, counter +1.
2. **Atomic $inc:** `node scripts/stress-endorse.mjs <reelId> 25 --distinct` → `25×200`, counter +25.
3. **Split Context:** React DevTools → Profiler → record while clicking filters: `ThemeToggle` does not render.
4. **Zero-effect filtering:** no `useEffect` in `FilterBar` / `ReelsFeed`.
5. **Autoplay:** scroll fast → only the clip that is >= 75% visible plays; the others pause.
6. **A11y:** Lighthouse Accessibility >= 95; no horizontal scroll at 375px; Tab reaches every button.
7. **Secrets:** `git log -p | grep -i mongodb+srv` → no results.