// [LAB5][Ex 2.2] Bearer Firebase ID token guard — returns 401 before touching MongoDB
import { adminAuth } from '../lib/firebaseAdmin.js';

export async function verifyFirebaseToken(req, res, next) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing token' });
  }
  try {
    req.user = await adminAuth().verifyIdToken(header.slice('Bearer '.length));
    next();
  } catch (err) {
    console.warn('[auth]', err.code ?? err.message);
    return res.status(401).json({ error: 'Unauthorized' });
  }
}