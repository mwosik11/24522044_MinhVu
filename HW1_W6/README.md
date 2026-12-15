# HW1_W6 — #JusticeForHimassTanVuu Media Social Platform

Lab 6 · Homework 1 · UIT S3T. A community evidence feed: incident stories, accessible post cards,
signed **direct-to-storage** image upload with progress and optimistic UI, and a real-time delta feed.

```
Browser ──(1) POST /api/v2/media/sign {mimeType,size} + Firebase Bearer──▶ Express 5
        ◀─────────── short-lived presigned PUT (R2) / signed fields (Cloudinary) ──┘
Browser ──(2) PUT/POST the binary directly ─────────────────────────▶ Cloudflare R2 / Cloudinary
Browser ──(3) POST /api/v2/posts {caption, mediaUrl, clientRequestId} ─▶ Express 5 ─▶ MongoDB (Mongoose 8)
                                                                          └─▶ Pusher "posts/inserted"
Every client ◀── delta (dedup by _id) ─────────────────────────────────────────────┘
```

## Tech stack
| Layer | Choice |
| --- | --- |
| Client | React 19 (`createRoot`, `StrictMode`), Vite 8, TypeScript strict, Zod 4, CSS Modules |
| Auth | Firebase Web modular SDK (Google sign-in) → `firebase-admin` `verifyIdToken` |
| API | Express 5 (native async errors), helmet, CORS allowlist, Zod 4 |
| Data | MongoDB + Mongoose 8 (`timestamps`, `{createdAt:-1}` index, unique idempotency key) |
| Media | Cloudflare R2 presigned PUT (`@aws-sdk/s3-request-presigner`) **or** Cloudinary signed upload |
| Real-time | Pusher Channels (`posts` / `inserted`) |
| Tests | Vitest, Supertest, Testing Library, axe-core |

## Requirement → implementation map
| HW1 requirement | Where |
| --- | --- |
| React 19 `createRoot`, TS strict, Zod on all inputs | `client/src/main.tsx`, `tsconfig.app.json`, `client/src/types/post.ts`, `server/src/schemas/*` |
| Stories carousel | `client/src/features/feed/StoriesStrip.tsx`, `StoryViewer.tsx` (native `<dialog>`) |
| WCAG 2.2 AA post cards: `<button>`, `aria-pressed`, `key={post._id}` | `EvidencePostCard.tsx`, `PostStream.tsx` |
| Native FormData / direct upload with progress bar | `client/src/lib/uploadToStorage.ts` (XHR progress), `EvidenceUploadForm.tsx` |
| Optimistic updates | `features/feed/feedReducer.ts`, `features/upload/usePublishEvidence.ts` |
| Pusher delta sync, dedup, cleanup | `features/feed/usePusherDelta.ts`, `feedReducer.ts` (`REMOTE_INSERTED`) |
| Express 5 + Mongoose 8 Post schema, `timestamps`, `createdAt` index | `server/src/models/Post.ts` |
| `POST /api/v2/media/sign` short-lived URL | `server/src/routes/media.ts`, `server/src/lib/storage.ts` (R2 TTL 120 s) |
| Firebase Bearer on all mutations → 401 | `server/src/middleware/requireAuth.ts` |
| 400 on > 5MB or bad MIME | `server/src/schemas/media.ts` (+ client magic-byte check) |
| Zero secrets in bundle | only `VITE_*` public values; `npm run check:bundle` |
| Zero GridFS / Heroku | ESLint `no-restricted-imports` / `no-restricted-syntax` |

## 1. Prerequisites
- Node.js ≥ 22 (24 LTS recommended), npm 10+
- MongoDB Atlas cluster (free tier is fine)
- Firebase project with **Google** sign-in enabled and `localhost` in *Authorized domains*
- Cloudflare R2 bucket **or** Cloudinary account
- Pusher Channels app (optional; without it the feed works but is not live)

## 2. Configure storage
**Cloudflare R2**
1. Create bucket `hw1-w6-evidence`, enable *Public access* (r2.dev URL or custom domain) → `CDN_BASE_URL`.
2. Create an R2 API token (Object Read & Write for that bucket) → `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, account id → `R2_ACCOUNT_ID`.
3. Bucket → Settings → CORS policy (needed for the browser PUT):
   ```json
   [{ "AllowedOrigins": ["http://localhost:5173"], "AllowedMethods": ["PUT"],
      "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
   ```

**Cloudinary** (alternative): set `STORAGE_PROVIDER=cloudinary` and the three `CLOUDINARY_*` values.

## 3. Run locally
```bash
# API
cd server
npm install
cp .env.example .env        # fill in MongoDB, Firebase project id, storage, Pusher
npm run dev                 # http://localhost:4000/api/health

# Client (new terminal)
cd client
npm install
cp .env.example .env.local  # Firebase web config + Pusher key/cluster
npm run dev                 # http://localhost:5173  (proxies /api → :4000)
```

## 4. Quality gates
```bash
cd server && npm run typecheck && npm run lint && npm test && npm run build
cd client && npm run typecheck && npm run lint && npm test && npm run build && npm run check:bundle
```
Current status: server 68 tests, client 69 tests, 0 lint warnings, axe 0 violations in Chrome
(desktop, dialog, 375 px), no horizontal scroll at 375 px, all targets ≥ 44 px, 0 console warnings.

## API
| Method & path | Auth | Body / query | Responses |
| --- | --- | --- | --- |
| `GET /api/health` | – | – | 200 `{status, storage}` |
| `POST /api/v2/media/sign` | Bearer | `{ mimeType: image/jpeg\|png\|webp, size ≤ 5242880 }` | 200 signed upload · 400 · 401 |
| `GET /api/v2/posts` | – | `?limit=1..50&before=<ISO>` | 200 `Post[]` newest first · 400 |
| `POST /api/v2/posts` | Bearer | `{ caption 1..500, mediaUrl (issued to caller), clientRequestId uuid }` | 201 new · 200 replay · 400 · 401 |

## Design decisions
- **Why the API checks `mediaUrl`:** only URLs under `evidence/<caller uid>/<uuid>.<ext>` (R2) or
  `evidence-feed/<caller uid>/<uuid>` (Cloudinary) are accepted, so nobody can post arbitrary or
  someone else's images.
- **Content-Length is signed** into the R2 URL, so the 5MB rule cannot be bypassed after signing.
- **Idempotency:** the browser generates `clientRequestId`; a unique index `{authorUid, clientRequestId}`
  turns double-clicks and retries into a 200 replay instead of duplicate posts or duplicate broadcasts.
- **TTL:** R2 URLs live 120 s (code contract, slide 25). Cloudinary signatures are valid for 1 hour by
  Cloudinary's own rule (slide 30), which is why the response reports `expiresIn: 3600`.
- **Like / Verify** are client-side toggles (UI requirement of HW1); persistence is out of scope.
- **Stories** are derived from the feed (newest post per author), not stored separately.