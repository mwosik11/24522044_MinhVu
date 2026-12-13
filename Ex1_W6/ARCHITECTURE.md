# ARCHITECTURE — Exercise 1: Presigned direct uploads

## Why GridFS was removed (Exercise 1.1)
- `gridfs-stream` is abandoned and broken on MongoDB Driver 6+.
- GridFS splits every file into 255KB BSON chunks: uploads and downloads hold
  database connections, inflate the working set in RAM and compete with normal queries.
- Binaries inside the database cannot be cached by a CDN or transformed on the fly;
  every view costs server bandwidth.

## Direct-upload flow
```
Client ──1. POST /api/v2/media/sign {mimeType,size} + Bearer ──▶ Express 5
Client ◀── { key, uploadUrl, publicUrl, expiresIn, requiredHeaders } ──
Client ──2. PUT bytes (Content-Type, Content-Length) ──────────▶ Cloudflare R2
Client ──3. POST /api/v2/posts {caption, mediaUrl} + Bearer ───▶ Express 5 ──▶ MongoDB (URL only)
```

## Security guardrails
| Threat | Guardrail | Where |
|---|---|---|
| Anonymous uploads | Firebase ID token required (401) | middleware/requireAuth.ts |
| Executables / SVG | MIME allow-list: jpeg, png, webp | schemas/media.ts |
| Oversized files | 5MB limit in Zod + Content-Length signed into the URL | schemas/media.ts, lib/r2Storage.ts |
| Leaked or replayed URL | 300s expiry, one object key per URL | lib/r2Storage.ts |
| Overwriting other files | server-generated `evidence/<uid>/<uuid>.<ext>` keys | routes/media.ts |
| Posting an external or foreign URL | key must sit in the caller's folder and exist in R2 | routes/posts.ts |
| Impersonation | author taken from the token, body identity fields stripped | routes/posts.ts |
| Spoofed avatar MIME | magic-byte check + multer limits (2MB, 1 file) | middleware/avatarUpload.ts |
| Secret leakage | R2 and Firebase Admin keys live only in the server `.env` | config/env.ts |

## Deviations from the slide contract
- **Mongoose 9 instead of 8**: every Mongoose 8 release depends on a MongoDB driver
  with critical advisories (GHSA-qmhq-mh7j-xr7c, GHSA-77w5-j825-v4qm,
  GHSA-c5cf-gf4q-92vj). The fix ships only in Mongoose >= 9.11.5; the APIs used
  here are identical in both versions.
- **Presigned TTL 300s** (configurable 30–300) per the Exercise 1.2 guardrail;
  the Sprint 2 sample used 120s.
- **Content-Length is signed** together with Content-Type, so R2 itself enforces the size limit.
- **Multer size errors return 400** to match the Sprint 2 checklist.