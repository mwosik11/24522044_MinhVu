import { z } from 'zod';

const optional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

const ClientEnvSchema = z.object({
  VITE_API_BASE_URL: optional,
  VITE_FIREBASE_API_KEY: optional,
  VITE_FIREBASE_AUTH_DOMAIN: optional,
  VITE_FIREBASE_PROJECT_ID: optional,
  VITE_FIREBASE_APP_ID: optional,
  VITE_PUSHER_KEY: optional,
  VITE_PUSHER_CLUSTER: optional,
});

const raw = ClientEnvSchema.parse(import.meta.env);

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

function firebaseConfig(): FirebaseWebConfig | null {
  const { VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID } = raw;
  if (!VITE_FIREBASE_API_KEY || !VITE_FIREBASE_AUTH_DOMAIN || !VITE_FIREBASE_PROJECT_ID || !VITE_FIREBASE_APP_ID) {
    return null;
  }
  return {
    apiKey: VITE_FIREBASE_API_KEY,
    authDomain: VITE_FIREBASE_AUTH_DOMAIN,
    projectId: VITE_FIREBASE_PROJECT_ID,
    appId: VITE_FIREBASE_APP_ID,
  };
}

/** Public, browser-safe configuration. Secrets never have a VITE_ prefix. */
export const clientEnv = {
  apiBaseUrl: (raw.VITE_API_BASE_URL ?? '').replace(/\/+$/, ''),
  firebase: firebaseConfig(),
  pusher:
    raw.VITE_PUSHER_KEY && raw.VITE_PUSHER_CLUSTER
      ? { key: raw.VITE_PUSHER_KEY, cluster: raw.VITE_PUSHER_CLUSTER }
      : null,
} as const;