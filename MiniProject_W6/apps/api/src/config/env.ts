import { z } from 'zod';

const blank = (value: unknown) => (value === '' ? undefined : value);
const optionalText = z.preprocess(blank, z.string().trim().min(1).optional());

const Schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().trim().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
    TRUST_PROXY: z.preprocess(blank, z.coerce.number().int().min(0).max(5).default(0)),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must be a mongodb:// or mongodb+srv:// URI'),
    FIREBASE_PROJECT_ID: z.string().trim().min(1),
    ADMIN_UIDS: optionalText,
    CORS_ORIGINS: optionalText,
    S3_ENDPOINT: z.preprocess(blank, z.url({ protocol: /^https$/ }).optional()),
    S3_REGION: z.string().trim().min(1).default('auto'),
    S3_BUCKET: optionalText,
    S3_ACCESS_KEY_ID: optionalText,
    S3_SECRET_ACCESS_KEY: optionalText,
    CDN_PUBLIC_BASE_URL: z.preprocess(blank, z.url({ protocol: /^https$/ }).optional()),
    SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(900).default(120),
    PUSHER_APP_ID: optionalText,
    PUSHER_KEY: optionalText,
    PUSHER_SECRET: optionalText,
    PUSHER_CLUSTER: z.string().trim().min(1).default('ap1'),
    SENTRY_DSN: z.preprocess(blank, z.url().optional())
  })
  .superRefine((env, ctx) => {
    const storage = [env.S3_ENDPOINT, env.S3_BUCKET, env.S3_ACCESS_KEY_ID, env.S3_SECRET_ACCESS_KEY, env.CDN_PUBLIC_BASE_URL];
    if (storage.some(Boolean) && !storage.every(Boolean)) {
      ctx.addIssue({ code: 'custom', path: ['S3_ENDPOINT'], message: 'S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and CDN_PUBLIC_BASE_URL must be set together' });
    }
    if (env.NODE_ENV === 'production' && !storage.every(Boolean)) {
      ctx.addIssue({ code: 'custom', path: ['S3_ENDPOINT'], message: 'direct signed media storage is required in production' });
    }
    if (env.NODE_ENV === 'production' && !env.CORS_ORIGINS) {
      ctx.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'is required in production (the deployed web origin)' });
    }
    const pusher = [env.PUSHER_APP_ID, env.PUSHER_KEY, env.PUSHER_SECRET];
    if (pusher.some(Boolean) && !pusher.every(Boolean)) {
      ctx.addIssue({ code: 'custom', path: ['PUSHER_APP_ID'], message: 'PUSHER_APP_ID, PUSHER_KEY and PUSHER_SECRET must be set together' });
    }
  });

export interface ApiConfig {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  trustProxy: number;
  mongodbUri: string;
  firebaseProjectId: string;
  adminUids: ReadonlySet<string>;
  corsOrigins: string[];
  storage: { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string; cdnPublicBaseUrl: string; ttlSeconds: number } | undefined;
  pusher: { appId: string; key: string; secret: string; cluster: string } | undefined;
  sentryDsn: string | undefined;
}

const list = (value: string | undefined) => (value ?? '').split(',').map((item) => item.trim()).filter(Boolean);

/** Pure parse: no import-time side effects, errors list variable names but never their values. */
export function loadConfig(source: NodeJS.ProcessEnv = process.env): ApiConfig {
  const parsed = Schema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.issues.map((issue) => `${issue.path.join('.')} ${issue.message}`).join('; ')}`);
  }
  const env = parsed.data;
  return {
    nodeEnv: env.NODE_ENV,
    host: env.HOST,
    port: env.PORT,
    trustProxy: env.TRUST_PROXY,
    mongodbUri: env.MONGODB_URI,
    firebaseProjectId: env.FIREBASE_PROJECT_ID,
    adminUids: new Set(list(env.ADMIN_UIDS)),
    corsOrigins: list(env.CORS_ORIGINS),
    storage:
      env.S3_ENDPOINT && env.S3_BUCKET && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY && env.CDN_PUBLIC_BASE_URL
        ? {
            endpoint: env.S3_ENDPOINT,
            region: env.S3_REGION,
            bucket: env.S3_BUCKET,
            accessKeyId: env.S3_ACCESS_KEY_ID,
            secretAccessKey: env.S3_SECRET_ACCESS_KEY,
            cdnPublicBaseUrl: env.CDN_PUBLIC_BASE_URL.replace(/\/+$/, ''),
            ttlSeconds: env.SIGNED_URL_TTL_SECONDS
          }
        : undefined,
    pusher: env.PUSHER_APP_ID && env.PUSHER_KEY && env.PUSHER_SECRET ? { appId: env.PUSHER_APP_ID, key: env.PUSHER_KEY, secret: env.PUSHER_SECRET, cluster: env.PUSHER_CLUSTER } : undefined,
    sentryDsn: env.SENTRY_DSN
  };
}
