// Smoke test against a RUNNING server (`npm run dev` / `npm start`): `npm run smoke`.
// `npm run smoke -- --write` (or SMOKE_MONGODB_URI) also inserts one post straight into MongoDB (an "external writer") so the
// server's Change Stream picks it up — the server logs `[change-stream:posts] insert …` and, when
// Pusher is configured, demo/realtime-viewer.html shows the delta live.
import 'dotenv/config';
import { randomUUID } from 'node:crypto';

const base = (process.env.SMOKE_BASE_URL ?? `http://127.0.0.1:${process.env.PORT ?? 4100}`).replace(/\/+$/, '');
let failures = 0;
const check = (ok, label, detail = '') => {
  console.warn(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};
const call = async (method, path, { body, token } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json, headers: res.headers };
};

const health = await call('GET', '/healthz');
check(health.status === 200, 'GET /healthz → 200', JSON.stringify(health.json?.dependencies));
for (const dep of ['postgres', 'mongodb']) check(health.json?.dependencies?.[dep] === 'up', `${dep} is up`);
check(['up', 'disabled'].includes(health.json?.dependencies?.redis), 'redis is up (or disabled in development)');
check(/^[0-9a-f-]{36}$/.test(health.headers.get('x-request-id') ?? ''), 'X-Request-Id issued');

const posts = await call('GET', '/api/v2/posts?limit=5');
check(posts.status === 200 && Array.isArray(posts.json), 'GET /api/v2/posts → 200 array (public)');
check((await call('GET', '/api/v2/streaks')).status === 200, 'GET /api/v2/streaks → 200 (public)');
check((await call('GET', '/api/v2/posts?limit=0')).status === 400, 'invalid limit → 400');

const anonymous = await call('POST', '/api/v2/posts', { body: { caption: 'x' } });
check(anonymous.status === 401, 'POST /api/v2/posts without token → 401');
check((await call('POST', '/api/v2/media/sign', { body: { mimeType: 'image/png', size: 1 }, token: 'forged.token.value' })).status === 401,
  'POST /api/v2/media/sign with a forged token → 401 (Firebase verification)');
check((await call('POST', '/api/v2/moderation/audit', { body: {} })).status === 401, 'POST /api/v2/moderation/audit without token → 401');
check((await call('POST', '/api/v1/media/sign')).status === 404, '/api/v1 is not served (slide: /api/v2/media/sign)');

const mongoUri = process.env.SMOKE_MONGODB_URI ?? (process.argv.includes('--write') ? process.env.MONGODB_URI : undefined);
if (mongoUri) {
  const { default: mongoose } = await import('mongoose');
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 });
  const caption = `smoke ${new Date().toISOString()}`;
  const now = new Date();
  const { insertedId } = await mongoose.connection.db.collection('posts').insertOne({
    authorUid: 'smoke-test', username: 'smoke', caption, mediaUrl: 'https://cdn.example.test/uploads/smoke.png',
    clientRequestId: randomUUID(), createdAt: now, updatedAt: now
  });
  await mongoose.disconnect();
  const listed = await call('GET', '/api/v2/posts?limit=20');
  check(Array.isArray(listed.json) && listed.json.some((p) => p.id === String(insertedId) && p.caption === caption),
    'post written to MongoDB is served by GET /api/v2/posts', String(insertedId));
  console.warn(`INFO  inserted post ${insertedId}: the server log should now show "[change-stream:posts] insert ${insertedId}"`);
}

console.warn(failures === 0 ? '\nSmoke test passed.' : `\n${failures} smoke check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
