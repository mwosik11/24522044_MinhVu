// Express 5 Bearer guard. The verifier is injected (Firebase Admin in production, a stub in tests).
// Guards REST chat posts AND the Pusher channel-authorization handshake.
export function createVerifyFirebaseToken(verifyIdToken) {
  return async function verifyFirebaseToken(req, res, next) {
    const header = req.get('Authorization') ?? '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing bearer token' });
    }
    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      return res.status(401).json({ error: 'Missing bearer token' });
    }

    let decoded;
    try {
      // Cryptographic check: signature, expiry, audience (= our Firebase project) and issuer
      decoded = await verifyIdToken(token);
    } catch {
      // Block invalid / expired tokens before anything reaches MongoDB or Pusher
      return res.status(401).json({ error: 'Unauthorized' });
    }

    req.user = {
      uid: decoded.uid,
      name: (decoded.name ?? decoded.email ?? 'Anonymous').slice(0, 80),
      picture: decoded.picture ?? null,
    };
    return next();
  };
}