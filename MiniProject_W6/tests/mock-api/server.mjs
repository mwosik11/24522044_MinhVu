// Contract-shaped mock of apps/api for Playwright and Lighthouse (no Firebase, MongoDB or Pusher needed).
// Mutations require the e2e build's fixed token, exactly like the real Bearer guard requires a Firebase token.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.MOCK_API_PORT ?? 4010);
const ALLOWED_ORIGINS = new Set(['http://127.0.0.1:4173', 'http://localhost:4173']);
const TOKEN = 'Bearer e2e-token';
const now = () => new Date().toISOString();
const row = (position, teamId, name, won, drawn, lost, gf, ga) => ({ teamId, name, position, played: won + drawn + lost, won, drawn, lost, goalsFor: gf, goalsAgainst: ga, goalDifference: gf - ga, points: won * 3 + drawn });

const table = [
  row(1, 'riverside-rovers', 'Riverside Rovers', 11, 3, 2, 34, 14),
  row(2, 'harbour-city', 'Harbour City', 10, 4, 2, 30, 15),
  row(3, 'northgate-athletic', 'Northgate Athletic', 9, 3, 4, 27, 18),
  row(4, 'old-mill-united', 'Old Mill United', 7, 5, 4, 24, 20),
  row(5, 'lakeside-town', 'Lakeside Town', 6, 5, 5, 21, 21),
  row(6, 'westbrook-wanderers', 'Westbrook Wanderers', 5, 5, 6, 19, 22),
  row(7, 'copper-valley', 'Copper Valley', 4, 5, 7, 17, 24),
  row(8, 'saint-elm-sc', 'Saint Elm SC', 3, 6, 7, 15, 23),
  row(9, 'man-dan-fc', 'Man Dan FC', 3, 4, 9, 13, 27),
  row(10, 'bayview-borough', 'Bayview Borough', 2, 4, 10, 11, 30)
];
const tracker = {
  teamId: 'man-dan-fc', teamName: 'Man Dan FC', losingStreak: 4, position: 9, positionDelta: -1, table, relegationZoneSize: 3,
  secondFromBottom: table[8], pointsAboveSecondFromBottom: 0,
  lastMatch: { matchId: 'm-16', opponentName: 'Harbour City', goalsFor: 0, goalsAgainst: 2, playedAt: '2026-12-20T15:00:00.000Z' },
  updatedAt: '2026-12-20T17:00:00.000Z'
};
const posts = [{ id: 'p-welcome', authorUid: 'seed', authorName: 'S3T Pulse', body: 'Matchday thread is open: share your reaction to the next Man Dan FC game.', mediaUrl: null, clientRequestId: '00000000-0000-4000-8000-000000000001', createdAt: '2026-12-20T12:00:00.000Z' }];
const reels = [{
  id: 'reel-demo', authorUid: 'seed', title: 'Handcam POV — 60 fps test pattern', videoUrl: 'https://cdn.pulse.test/demo/handcam-60fps.webm', targetFps: 60,
  recoil: [{ t: 0, pitchDeg: 0, yawDeg: 0 }, { t: 0.5, pitchDeg: 4, yawDeg: -1.5 }, { t: 1, pitchDeg: 1, yawDeg: 0.5 }, { t: 3, pitchDeg: 0, yawDeg: 0 }],
  endorsements: 3, clientRequestId: '00000000-0000-4000-8000-000000000002', createdAt: '2026-12-20T12:00:00.000Z'
}];
const petitions = new Map([
  ['riverside-playground-repair', { id: 'riverside-playground-repair', dossierId: 'riverside-playground-safety', title: 'Repair the Riverside playground fence', goal: 500, signatures: 128, createdAt: '2026-12-01T00:00:00.000Z' }],
  ['night-bus-14-report', { id: 'night-bus-14-report', dossierId: 'night-bus-route-14', title: 'Publish a monthly reliability report for route 14', goal: 300, signatures: 57, createdAt: '2026-12-02T00:00:00.000Z' }]
]);
const signers = new Set();
const dossiers = new Map([
  ['riverside-playground-safety', { id: 'riverside-playground-safety', title: 'Riverside playground safety review', summary: 'Residents collect photos and inspection notes about a broken playground fence and ask the district to repair it before the school holidays.', status: 'open', createdAt: '2026-12-01T00:00:00.000Z', evidence: [{ id: 'ev-1', kind: 'image', title: 'Photo of the broken fence section', sourceUrl: 'https://cdn.pulse.test/evidence/fence.jpg', verified: true, addedByUid: 'seed', clientRequestId: '00000000-0000-4000-8000-000000000003', createdAt: '2026-12-02T09:00:00.000Z' }] }],
  ['night-bus-route-14', { id: 'night-bus-route-14', title: 'Night bus route 14 reliability', summary: 'Commuters document late and cancelled night buses with timestamps and ask for a published reliability report.', status: 'verified', createdAt: '2026-12-02T00:00:00.000Z', evidence: [] }]
]);
const summary = (d) => ({ id: d.id, title: d.title, summary: d.summary, status: d.status, evidenceCount: d.evidence.length, petition: [...petitions.values()].find((p) => p.dossierId === d.id) ?? null, createdAt: d.createdAt });

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try { return JSON.parse(raw || '{}'); } catch { return null; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') return res.writeHead(204).end();
  const { pathname } = new URL(req.url ?? '/', 'http://mock');
  const authed = req.headers.authorization === TOKEN;

  if (req.method === 'GET') {
    if (pathname === '/api/health') return send(res, 200, { status: 'ok', service: 's3t-pulse-api', mongodb: 'up', realtime: 'log-only' });
    if (pathname === '/api/posts') return send(res, 200, posts);
    if (pathname === '/api/reels') return send(res, 200, reels);
    if (pathname === '/api/tracker') return send(res, 200, tracker);
    if (pathname === '/api/dossiers') return send(res, 200, [...dossiers.values()].map(summary));
    const dossier = /^\/api\/dossiers\/([a-z0-9-]+)$/.exec(pathname);
    if (dossier) {
      const found = dossiers.get(dossier[1]);
      return found ? send(res, 200, { ...summary(found), evidence: found.evidence }) : send(res, 404, { error: 'Dossier not found' });
    }
    return send(res, 404, { error: 'Not found' });
  }
  if (req.method === 'POST') {
    if (!authed) return send(res, 401, { error: 'Sign in required' });
    const body = await readJson(req);
    if (body === null) return send(res, 400, { error: 'Malformed JSON' });
    if (pathname === '/api/posts') {
      if (typeof body.body !== 'string' || !body.body.trim() || !UUID.test(body.clientRequestId ?? '')) return send(res, 400, { error: 'Invalid request body', issues: [{ path: 'body', message: 'Write something first' }] });
      const post = { id: `p-${randomUUID().slice(0, 8)}`, authorUid: 'e2e-user', authorName: 'E2E Fan', body: body.body.trim(), mediaUrl: null, clientRequestId: body.clientRequestId, createdAt: now() };
      posts.unshift(post);
      return send(res, 201, post);
    }
    const sign = /^\/api\/petitions\/([a-z0-9-]+)\/sign$/.exec(pathname);
    if (sign) {
      const petition = petitions.get(sign[1]);
      if (!petition) return send(res, 404, { error: 'Petition not found' });
      const already = signers.has(petition.id);
      if (!already) { signers.add(petition.id); petition.signatures += 1; }
      return send(res, 200, { petitionId: petition.id, signatures: petition.signatures, alreadySigned: already });
    }
    const evidence = /^\/api\/dossiers\/([a-z0-9-]+)\/evidence$/.exec(pathname);
    if (evidence) {
      const dossier = dossiers.get(evidence[1]);
      if (!dossier) return send(res, 404, { error: 'Dossier not found' });
      if (!/^https:\/\//.test(body.sourceUrl ?? '')) return send(res, 400, { error: 'Invalid request body', issues: [{ path: 'sourceUrl', message: 'Invalid URL' }] });
      const item = { id: `ev-${randomUUID().slice(0, 8)}`, kind: body.kind, title: body.title, sourceUrl: body.sourceUrl, verified: false, addedByUid: 'e2e-user', clientRequestId: body.clientRequestId, createdAt: now() };
      dossier.evidence.unshift(item);
      return send(res, 201, item);
    }
    return send(res, 404, { error: 'Not found' });
  }
  return send(res, 405, { error: 'Method not allowed' });
}).listen(PORT, '127.0.0.1', () => console.warn(`[mock-api] http://127.0.0.1:${PORT}`));
