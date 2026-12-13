# AGENTS.md — Lab 6 / Exercise 1

## Scope
Exercise 1.1 (replace GridFS with presigned direct uploads) and
Exercise 1.2 (Express 5 signing API, Mongoose post model, Multer hardening).

## Approved stack
- Node.js >= 20.6, TypeScript strict, ESM (`"type": "module"`)
- Express 5 (native async error handling), Zod v4
- Mongoose 9 on MongoDB Atlas, Firebase Admin SDK (modular imports)
- Cloudflare R2 via `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`
- Multer >= 2.3.0 with memory storage, for small avatars only

## Commands
- `npm run dev` — start the API on PORT (default 5001) using `.env`
- `npm run typecheck` / `npm run lint` / `npm test` / `npm run build`
- `npm run demo -- <image>` — end-to-end upload check against the running API

## Architecture rules
- Routes receive dependencies through `createApp(deps)`; never create SDK clients inside routes
- Every request body and query string is parsed with Zod before use
- Identity comes only from the verified Firebase token, never from the request body
- The server generates every storage key; clients never choose paths
- Evidence media goes directly to R2; only avatars (<= 2MB) pass through Multer

## Forbidden patterns
- `gridfs-stream`, `multer-gridfs-storage`, storing binaries in MongoDB
- Mongoose callbacks, `useNewUrlParser` / `useUnifiedTopology`
- `try/catch` + `next(err)` boilerplate in async routes (Express 5 forwards rejections)
- Trusting `file.mimetype` without a magic-byte check
- Presigned URLs that live longer than 300 seconds
- `*.herokuapp.com` URLs; committing `.env`, service-account JSON or R2 keys

## Commit convention
Conventional Commits: `type(scope): summary`