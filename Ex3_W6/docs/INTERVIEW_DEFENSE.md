# Live Defense — Challenge Bank A–D (slide 28)

Three-minute answers, each tied to code that already exists in this
repository. Format: **problem → fix → proof**.

---

## Challenge A — Media upload security (Multer)

**Problem.** An Express 5 upload route on an old Multer (below 2.3.0,
GHSA-qvfw-j98x-7q72) trusts the client's `Content-Type`, has no size cap and
buffers whatever arrives.

**Fix** (Ex1 `6f20816`, `Ex1_W6/src/middleware/avatarUpload.ts`):

```ts
export const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1, fields: 0, parts: 1 },
  fileFilter: (_req, file, callback) => {
    // First gate: the declared MIME type. The magic-byte check in the route is the real gate.
    if ((ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.mimetype)) callback(null, true)
    else callback(new HttpError(400, 'UNSUPPORTED_MEDIA_TYPE', 'Avatar must be a JPEG, PNG or WebP image'))
  },
})
```

The route then calls `detectImageType(file.buffer)` (`src/lib/imageSignature.ts`),
which compares the first bytes with the JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`
and WebP `RIFF….WEBP` signatures.

**Point to make in the defense.** `fileFilter` runs when Multer sees the part
headers, *before* any file bytes are read, so it can only check the declared
MIME type. The magic-byte check has to run after the bytes are in memory, and
`limits.fileSize` guarantees that is at most 2 MB. Large media never touches
the server: it goes straight to R2 through a presigned URL (Ex1 `79eba4d`).

**Proof.** `Ex1_W6/tests/media.avatar.test.ts` — *rejects an executable
disguised as a PNG (magic bytes)*, *rejects a JPEG that claims to be a PNG*,
*rejects a disallowed declared type in fileFilter*, *rejects files over the
2MB avatar limit*. Multer is `^2.5.0` and `npm audit` is clean.

---

## Challenge B — Pusher feed race condition

**Problem.** Optimistic render plus a Pusher event for the same post mounts the
card twice; an event that arrives before `GET /posts` resolves is lost when the
fetch result replaces the list.

**Fix** (Ex0 `f0d4119`, `Ex0_W6/src/features/feed/feedReducer.ts`):

```ts
export function upsertById(posts: readonly Post[], incoming: Post): readonly Post[] {
  const index = posts.findIndex((p) => p._id === incoming._id)
  if (index === -1) return [incoming, ...posts]
  if (posts[index] === incoming) return posts // same reference → no re-render
  return posts.with(index, incoming) // ES2023, immutable
}

case 'FETCH_SUCCESS': {
  // Keep realtime posts that are not part of the fetched result
  const fetchedIds = new Set(action.posts.map((p) => p._id))
  const liveOnly = state.posts.filter((p) => !fetchedIds.has(p._id))
  return { status: 'ready', posts: [...liveOnly, ...action.posts] }
}
```

**Point to make.** The slide's one-liner
`prev => prev.some(p => p._id === doc._id) ? prev : [doc, ...prev]` fixes the
duplicate, but it drops *updates* to an existing post. Upserting by `_id`
fixes both. It runs inside a reducer, so it always reads the latest state and
never a stale closure.

**Proof.** Ex0 reducer tests — *does not duplicate when the same _id arrives
twice*, *returns the SAME reference for the identical object (no re-render)*,
*FETCH_SUCCESS keeps realtime posts that arrived before the fetch resolved*.

---

## Challenge C — MCP tool JSON-RPC contract

**Problem.** A custom WCAG audit tool (`audit_wcag_route` on the slide,
`audit_wcag_buttons` in Ex2) returns free text and logs with
`console.log`. Clients that parse results break, and over stdio the log lines
corrupt the JSON-RPC stream.

**Fix** (Ex2 `208ce48`, `cd2e826`, `Ex2_W6/src/server/createServer.ts`, abridged):

```ts
server.registerTool('audit_wcag_buttons', {
  inputSchema: DirInput,
  outputSchema: A11yReportSchema,
  annotations: { readOnlyHint: true, openWorldHint: false },
}, async ({ dir }) => jsonResult(summary, report))

function jsonResult<T extends Record<string, unknown>>(summary: string, report: T) {
  return {
    content: [{ type: 'text' as const, text: `${summary}\n${JSON.stringify(report, null, 2)}` }],
    structuredContent: report,
  }
}
```

And every diagnostic goes through `log()` (`src/log.ts`), which writes to
**stderr** only; stdout carries nothing but JSON-RPC frames.

**Point to make.** `structuredContent` must match `outputSchema`, or the SDK
rejects the result. The text block must *also* carry the JSON: the AI SDK
forwards only `content` to the model. When it carried just a summary, the
model invented `Modal.tsx:14` (Ex2 audit #04).

**Proof.** `Ex2_W6/tests/server.test.ts` — *check_env_leaks returns
structuredContent with masked findings*, *repeats the findings as JSON in the
text block*; `e2e.agent.test.ts` — the model receives the real file and line.

---

## Challenge D — 90-second AI code audit

The 20-line PR an agent produced:

```tsx
// client: LatestPost.tsx
export function LatestPost({ teamId }: { teamId: string }) {
  const [posts, setPosts] = useState<Post[]>([])
  useEffect(() => {
    const id = setInterval(async () => {
      const res = await fetch(`/api/posts?team=${teamId}`)
      const data = await res.json()                          // ①
      setPosts([...posts, ...data])                          // ②
    }, 5000)
    return () => clearInterval(id)
  }, [])                                                     // ②
  return <ul>{posts.map((p) => <li key={p._id}>{p.title}</li>)}</ul>
}

// server: routes/posts.ts
router.post('/api/posts', requireAuth, async (req, res) => {
  const post = await Post.create(req.body)                   // ③
  res.status(201).json(post)
})
```

**The three defects**

1. **No `response.ok` check (①).** `fetch` resolves on 404/500. The code
   parses an HTML error page, or `{ error }`, and spreads it into state.
2. **Stale closure (②).** The effect runs once (`[]`), so the interval keeps
   the first render's `posts` (always `[]`) and the first `teamId`. Each
   tick replaces the list instead of appending, and a team change is ignored.
3. **No runtime validation of `req.body` (③).** Any JSON reaches
   `Post.create`: mass assignment of `authorId`, `likes` or `createdAt`, and
   unbounded strings.

**Fixes in this repository**

| Defect | Fix | Proof |
| --- | --- | --- |
| ① | `fetchJson()` throws `HttpError` unless `response.ok`, then parses with Zod — `Ex3_W6/src/lib/fetchJson.ts` | `tests/lib/fetchJson.test.ts` › *throws HttpError … instead of parsing a 404 body* (mutation-checked) |
| ② | Reducer + functional dispatch, effect depends on `[url]` and aborts on cleanup — `Ex3_W6/src/features/matches/useMatches.ts` | `react-hooks/exhaustive-deps` in CI; `tests/features/matchesReducer.test.ts` |
| ③ | Zod schema with an explicit field list parses `req.body`; author comes from the verified token — Ex1 `5801ff4` | `Ex1_W6/tests/posts.test.ts` › *creates a post and takes identity from the token, not the body*, *rejects an empty caption and a non-https URL* |

**How I find them in 90 seconds:** read the data path from the outside in.
(1) Every `await fetch` — where is the status check? (2) Every
`useEffect` — which values does it read, and which are in the dependency
array? (3) Every handler — what touches `req.body` before it reaches the
database?