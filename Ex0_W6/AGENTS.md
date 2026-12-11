# AGENTS.md — Lab 6 / Exercise 0

## Scope
Exercise 0.1 (React 19 createRoot, strict TypeScript, auth hygiene)
and Exercise 0.2 (native FormData, stable keys, delta feed sync).

## Approved stack
- React 19 (`createRoot`), TypeScript strict mode, Zod v4, Vite
- Firebase Modular SDK (v10+), pusher-js

## Mandatory verification pipeline (run before every commit)
1. `npm run typecheck` — zero errors
2. `npm run lint`
3. `npm test` — all Vitest suites green
4. `npm run build`

## Forbidden patterns
- `ReactDOM.render`, class components, `defaultProps`
- Firebase v8 namespaced API (`firebase.auth()`)
- The `form-data` package in browser code; manual `Content-Type` for FormData
- `key={index}`; clickable `<div>` instead of `<button>`
- `gridfs-stream`, `multer-gridfs-storage`, `*.herokuapp.com` URLs
- Committing `.env` files, API secrets or private keys

## Commit convention
Conventional Commits: `type(scope): summary`, e.g. `feat(auth): ...`