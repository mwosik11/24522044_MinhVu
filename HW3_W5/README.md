# HW3 — Multi-Room Real-Time Chat & Production Deploy

Lab 5 · UIT S3T. Two rooms behind Google sign-in — **Community Appeal Hub** (#JusticeForHimassTanVuu evidence
verification) and **Hen Ho Nhung Khong Yeu** (Khiem & Huong Giang tactical debate).

## Live deployment
- Client: `https://<your-app>.vercel.app`  ← fill in after deploying
- API: `https://<your-api>.onrender.com/api/health`

## Architecture
```
Browser (React 19)                         Server (Express 5)                       MongoDB Atlas (replica set)
  Firebase modular sign-in ── ID token ──▶ verifyFirebaseToken (401) ──▶ POST message ──▶ messages.insert
  pusher-js (1 WebSocket)  ◀── private-room-<id> ◀── Pusher ◀── trigger ◀── Change Stream (insert, our rooms)
  /api/pusher/auth (Bearer) ──────────────▶ signs the private-channel subscription
```
- The REST API only **persists**; the scoped Change Stream **broadcasts** (reconnects with backoff, resumes after the last event).
- `useRealtimeRoom(roomId)` → deps `[roomId, dispatch]`, full teardown → exactly one socket per tab.
- `@container` (600px) switches the two-column workspace to a stacked drawer driven by `aria-expanded`.
- WebMCP `sendSupportMessage` (consent-gated) is registered only while a user is signed in.

## Run locally
```bash
# 1) Fill server/.env (see server/.env.example) — MongoDB must be a replica set (Atlas M0 recommended)
cd server && npm install && npm test && npm run dev        # http://localhost:4200/api/health
# 2) Fill client/.env.local (see client/.env.example)
cd client && npm install && npm run dev                    # http://localhost:5175
```
Local replica set alternative (Docker, port 27018 to avoid clashing with HW1/HW2):
```bash
docker run -d --name mongo-rs -p 27018:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec mongo-rs mongosh --quiet --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
# MONGODB_URI=mongodb://127.0.0.1:27018/uits3t_lab5_hw3?replicaSet=rs0&directConnection=true
```

## Verification
1. `cd server && npm test` → 7/7 pass (auth guard, routes, channel auth HMAC, change stream reconnect).
2. DevTools → Network → **WS**: exactly **1** connection to `ws-<cluster>.pusher.com`; send 20 messages → still 1.
3. Switch rooms → the old socket closes, one new socket opens (still 1 active).
4. Two browsers (normal + incognito, two Google accounts) → messages appear live in both, no duplicates.
5. `curl -X POST <api>/api/v2/rooms/appeal-hub/messages -H 'Content-Type: application/json' -d '{"text":"hi"}'` → **401**.
6. Resize below 600px of chat width → "Rooms" toggle appears; `aria-expanded` flips and shows/hides the drawer.
7. Lighthouse (production build, incognito) → Accessibility ≥ 95.
8. `git log -p | grep -E "PUSHER_SECRET=[0-9a-f]{20}|mongodb\+srv://[^<:]+:[^<@]+@"` → no results (only matches real credentials, not the `<user>:<password>` placeholders).

## Deploy (Atlas + Render + Vercel)
1. **MongoDB Atlas**: free M0 cluster → Database Access user → Network Access `0.0.0.0/0` (Render has dynamic IPs) → copy the `mongodb+srv://` URI.
2. **Firebase**: project → Authentication → Sign-in method → enable **Google** → Project settings → add a Web app → copy the config.
3. **Pusher**: Channels app (cluster `ap1`) → App Keys: `app_id`, `key`, `secret`, `cluster`.
4. **Render** (API): New Web Service from the repo → Root Directory `HW3_W5/server` → Build `npm install` → Start `npm start` → Health check `/api/health` → env vars: `MONGODB_URI`, `FIREBASE_PROJECT_ID`, `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER`, `CLIENT_ORIGIN`, `NODE_VERSION=22`.
5. **Vercel** (client): import the repo → Root Directory `HW3_W5/client` → Framework Vite → env vars: all `VITE_*` from `client/.env.example`, with `VITE_API_BASE_URL=https://<your-api>.onrender.com`.
6. Back in **Render**: `CLIENT_ORIGIN=https://<your-app>.vercel.app,http://localhost:5175`. In **Firebase** → Authentication → Settings → **Authorized domains**: add `<your-app>.vercel.app`.
7. Open the Vercel URL, sign in, run the verification list above, then put both URLs at the top of this README.

> Render's free tier sleeps after ~15 minutes idle: the first request takes up to a minute, and the Change Stream reopens on wake.