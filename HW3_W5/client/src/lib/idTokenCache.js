// Latest Firebase ID token, kept in sync by onIdTokenChanged (fires on sign-in AND hourly refresh).
// pusher-js calls headersProvider synchronously, so it needs a cached value instead of a Promise.
let cachedIdToken = null

export function setCachedIdToken(token) {
  cachedIdToken = token
}

export function getCachedIdToken() {
  return cachedIdToken
}