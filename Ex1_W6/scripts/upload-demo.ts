/**
 * End-to-end check of the direct-upload pipeline against the running API:
 *   0. sign in with Firebase (REST)   → ID token
 *   1. POST /api/v2/media/sign        → presigned PUT URL
 *   2. PUT the bytes straight to R2   → Express never sees the binary
 *   3. POST /api/v2/posts             → persist the CDN URL in MongoDB
 *   4. GET  /api/v2/posts             → read it back
 *
 * Usage: npm run demo -- ./path/to/image.jpg
 */
import { readFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { z } from 'zod'
import { detectImageType } from '../src/lib/imageSignature.js'

const DemoEnv = z.object({
  DEMO_API_BASE_URL: z.url(),
  DEMO_FIREBASE_WEB_API_KEY: z.string().min(1),
  DEMO_EMAIL: z.email(),
  DEMO_PASSWORD: z.string().min(6),
})

const SignedUploadSchema = z.object({
  key: z.string(),
  uploadUrl: z.url(),
  publicUrl: z.url(),
  expiresIn: z.number(),
  requiredHeaders: z.record(z.string(), z.string()),
})

const env = DemoEnv.parse(process.env)
const api = env.DEMO_API_BASE_URL
const filePath = process.argv[2]

if (!filePath) {
  console.error('Usage: npm run demo -- <path-to-jpeg|png|webp>')
  process.exit(1)
}

function step(title: string) {
  console.log(`\n▶ ${title}`)
}

async function readJson(res: Response): Promise<unknown> {
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(body)}`)
  return body
}

function expectStatus(res: Response, expected: number, label: string) {
  const ok = res.status === expected
  console.log(`  ${ok ? '✔' : '✘'} ${label}: expected ${expected}, got ${res.status}`)
  if (!ok) process.exitCode = 1
}

step('0. Sign in with Firebase to obtain an ID token')
const signInRes = await fetch(
  `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${env.DEMO_FIREBASE_WEB_API_KEY}`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: env.DEMO_EMAIL, password: env.DEMO_PASSWORD, returnSecureToken: true }),
  },
)
const { idToken } = z.object({ idToken: z.string() }).parse(await readJson(signInRes))
const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }
console.log('  ✔ ID token received')

step('Guard checks')
expectStatus(
  await fetch(`${api}/api/v2/media/sign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mimeType: 'image/png', size: 1000 }),
  }),
  401,
  'sign without token',
)
expectStatus(
  await fetch(`${api}/api/v2/media/sign`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ mimeType: 'image/png', size: 6 * 1024 * 1024 }),
  }),
  400,
  'sign a 6MB file',
)
expectStatus(
  await fetch(`${api}/api/v2/media/sign`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ mimeType: 'application/x-msdownload', size: 1000 }),
  }),
  400,
  'sign an executable',
)

step('1. Request a presigned upload URL')
const bytes = new Uint8Array(await readFile(filePath))
const mimeType = detectImageType(bytes)
if (!mimeType) throw new Error(`${filePath} is not a JPEG, PNG or WebP image`)

const signed = SignedUploadSchema.parse(
  await readJson(
    await fetch(`${api}/api/v2/media/sign`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ mimeType, size: bytes.byteLength }),
    }),
  ),
)
console.log(`  ✔ key=${signed.key} (expires in ${signed.expiresIn}s)`)

step('2. PUT the binary directly to R2 (bypassing Express)')
const putRes = await fetch(signed.uploadUrl, { method: 'PUT', headers: signed.requiredHeaders, body: bytes })
if (!putRes.ok) throw new Error(`R2 rejected the upload: HTTP ${putRes.status} ${await putRes.text()}`)
console.log(`  ✔ R2 accepted ${bytes.byteLength} bytes`)

step('3. Persist the CDN URL as a post')
const post = await readJson(
  await fetch(`${api}/api/v2/posts`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ caption: `Demo upload: ${basename(filePath)}`, mediaUrl: signed.publicUrl }),
  }),
)
console.log('  ✔ created', post)

step('4. Read the feed back')
const feed = z.array(z.object({ _id: z.string(), caption: z.string() })).parse(
  await readJson(await fetch(`${api}/api/v2/posts?limit=3`)),
)
console.log('  ✔ latest captions:', feed.map((p) => p.caption))

console.log(`\nOpen the image: ${signed.publicUrl}`)