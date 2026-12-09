import { createHash } from 'node:crypto';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// HW1 has no Firebase Auth yet (that comes in HW3), so the client generates an anonymous UUID
// and sends it in the X-Voter-Id header. In HW3, replace voterId with req.user.uid from verifyFirebaseToken.
export function readVoterId(req) {
  const raw = req.get('X-Voter-Id');
  return typeof raw === 'string' && UUID_RE.test(raw) ? raw.toLowerCase() : null;
}

// voterHash = sha256(salt + ip + voterId) — per the slide 30 contract: sha256(req.ip + uid).
export function computeVoterHash({ ip, voterId, salt }) {
  return createHash('sha256').update(`${salt}|${ip}|${voterId}`).digest('hex');
}