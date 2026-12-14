# project-rules.md — HW1_W6 (Lab 6 · Homework 1)

Rules every AI assistant (Copilot, Cursor, ChatGPT, Claude…) must read **before** proposing code in this folder.

## Stack (do not deviate)
- Client: React 19 (`createRoot` from `react-dom/client`) + Vite + **TypeScript strict** + **Zod v4**.
- Server: **Express 5** + **Mongoose 8** + Zod v4, ESM, TypeScript strict.
- Auth: Firebase **modular** SDK on the client, `firebase-admin` `verifyIdToken` on the server.
- Media: **signed direct upload** (Cloudflare R2 presigned PUT or Cloudinary signed upload). The API never receives the binary.
- Real-time: Pusher Channels, channel `posts`, event `inserted`, **delta merge** only.

## Forbidden (instant rejection in review)
- `ReactDOM.render`, class components, `defaultProps`.
- `gridfs-stream`, `multer-gridfs-storage`, any media stored in MongoDB.
- Node's `form-data` package in browser code; manual multipart `Content-Type` boundaries.
- Firebase v8 namespaced API (`firebase.auth()`, `firebase/compat/*`).
- Mongoose callbacks, `useNewUrlParser`, `useUnifiedTopology`.
- `*.herokuapp.com` URLs, hard-coded secrets, committing `.env`.
- `key={index}`, clickable `<div>`, `<center>`, `dangerouslySetInnerHTML`, `console.log` in JSX.
- `useEffect` used to copy/derive state (filtering, stories, validation are computed during render).

## Required patterns
- Every external boundary is parsed with Zod: request bodies, query strings, env vars, REST responses, Pusher payloads.
- Every `fetch` checks `res.ok`; every effect that subscribes/fetches returns a cleanup (`AbortController`, `unbind_all`, `disconnect`).
- Interactive controls are `<button type="button">` with `aria-pressed` for toggles; every input has `<label htmlFor={useId()}>`.
- Touch targets ≥ 44×44 px, text contrast ≥ 4.5:1, visible `:focus-visible`, zero horizontal scroll at 375 px.
- Mutating API routes require a Firebase Bearer token (401 otherwise); author identity comes from the token, never from the body.

## Verification before every commit
```bash
cd server && npm run typecheck && npm run lint && npm test
cd client && npm run typecheck && npm run lint && npm test && npm run build && npm run check:bundle
```