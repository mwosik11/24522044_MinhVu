import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import type { Env } from '../config/env.js'
import type { TokenVerifier } from '../types/domain.js'

type FirebaseAdminConfig = Pick<Env, 'FIREBASE_PROJECT_ID' | 'FIREBASE_CLIENT_EMAIL' | 'FIREBASE_PRIVATE_KEY'>

/** Builds a verifier backed by the Firebase Admin SDK (modular imports). */
export function createFirebaseVerifier(config: FirebaseAdminConfig): TokenVerifier {
  const app =
    getApps()[0] ??
    initializeApp({
      credential: cert({
        projectId: config.FIREBASE_PROJECT_ID,
        clientEmail: config.FIREBASE_CLIENT_EMAIL,
        privateKey: config.FIREBASE_PRIVATE_KEY,
      }),
    })
  const auth = getAuth(app)

  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken)
    const name: unknown = decoded.name ?? decoded.email
    return { uid: decoded.uid, name: typeof name === 'string' && name.length > 0 ? name : 'anonymous' }
  }
}