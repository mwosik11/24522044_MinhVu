import { z } from 'zod';

const blank = (value: unknown) => (value === '' ? undefined : value);
const Env = z.object({
  MODE: z.string(),
  VITE_API_BASE_URL: z.preprocess(blank, z.string().default('')),
  VITE_FIREBASE_API_KEY: z.preprocess(blank, z.string().optional()),
  VITE_FIREBASE_AUTH_DOMAIN: z.preprocess(blank, z.string().optional()),
  VITE_FIREBASE_PROJECT_ID: z.preprocess(blank, z.string().optional()),
  VITE_FIREBASE_APP_ID: z.preprocess(blank, z.string().optional()),
  VITE_PUSHER_KEY: z.preprocess(blank, z.string().optional()),
  VITE_PUSHER_CLUSTER: z.preprocess(blank, z.string().default('ap1')),
  VITE_SENTRY_DSN: z.preprocess(blank, z.url().optional()),
  VITE_SENTRY_ENVIRONMENT: z.preprocess(blank, z.string().default('development'))
});

const env = Env.parse(import.meta.env);

/** All public (VITE_*) configuration, validated once. Secrets never live in the web bundle. */
export const config = {
  mode: env.MODE,
  /** '' = same origin (/api proxied in dev); the deployed web points at the Render API. */
  apiBaseUrl: env.VITE_API_BASE_URL.replace(/\/+$/, ''),
  firebase:
    env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_AUTH_DOMAIN && env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_APP_ID
      ? { apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN, projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID }
      : undefined,
  pusher: env.VITE_PUSHER_KEY ? { key: env.VITE_PUSHER_KEY, cluster: env.VITE_PUSHER_CLUSTER } : undefined,
  sentry: env.VITE_SENTRY_DSN ? { dsn: env.VITE_SENTRY_DSN, environment: env.VITE_SENTRY_ENVIRONMENT } : undefined
} as const;
