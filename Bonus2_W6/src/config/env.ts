import { z } from 'zod';

/** Blank values in .env files mean "not set". */
const optionalText = z.preprocess((value) => (value === '' ? undefined : value), z.string().trim().min(1).optional());

const ConfigSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().trim().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(4100),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must be a postgresql:// URL'),
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must be a mongodb:// or mongodb+srv:// URI'),
    FIREBASE_PROJECT_ID: z.string().trim().min(1),
    CORS_ORIGIN: optionalText,
    REDIS_URL: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().regex(/^rediss?:\/\//, 'must be a redis:// or rediss:// URL').optional()
    ),
    MEDIA_RATE_LIMIT: z.coerce.number().int().positive().default(30),
    MEDIA_RATE_WINDOW_MS: z.coerce.number().int().min(1_000).default(60_000),
    S3_ENDPOINT: z.url({ protocol: /^https?$/ }),
    S3_REGION: z.string().trim().min(1).default('auto'),
    S3_BUCKET: z.string().trim().min(1),
    S3_ACCESS_KEY_ID: z.string().trim().min(1),
    S3_SECRET_ACCESS_KEY: z.string().trim().min(1),
    CDN_PUBLIC_BASE_URL: z.url({ protocol: /^https?$/ }),
    SIGNED_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(900).default(120),
    PUSHER_APP_ID: optionalText,
    PUSHER_KEY: optionalText,
    PUSHER_SECRET: optionalText,
    PUSHER_CLUSTER: z.string().trim().min(1).default('ap1')
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production') {
      if (!value.REDIS_URL) {
        ctx.addIssue({ code: 'custom', path: ['REDIS_URL'], message: 'is required in production (distributed media quota)' });
      }
      if (!value.CDN_PUBLIC_BASE_URL.startsWith('https://')) {
        ctx.addIssue({ code: 'custom', path: ['CDN_PUBLIC_BASE_URL'], message: 'must use https in production' });
      }
    }
    const pusher = [value.PUSHER_APP_ID, value.PUSHER_KEY, value.PUSHER_SECRET];
    if (pusher.some(Boolean) && !pusher.every(Boolean)) {
      ctx.addIssue({ code: 'custom', path: ['PUSHER_APP_ID'], message: 'PUSHER_APP_ID, PUSHER_KEY and PUSHER_SECRET must be set together' });
    }
  });

export type RawConfig = z.infer<typeof ConfigSchema>;

export interface AppConfig {
  nodeEnv: RawConfig['NODE_ENV'];
  host: string;
  port: number;
  databaseUrl: string;
  mongodbUri: string;
  firebaseProjectId: string;
  corsOrigins: string[];
  redisUrl: string | undefined;
  mediaRateLimit: number;
  mediaRateWindowMs: number;
  s3: { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string };
  cdnPublicBaseUrl: string;
  signedUrlTtlSeconds: number;
  pusher: { appId: string; key: string; secret: string; cluster: string } | undefined;
}

/** Parses configuration without side effects (no import-time throw, testable with any source). */
export function loadConfig(source: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = ConfigSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  const env = parsed.data;
  return {
    nodeEnv: env.NODE_ENV,
    host: env.HOST,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    mongodbUri: env.MONGODB_URI,
    firebaseProjectId: env.FIREBASE_PROJECT_ID,
    corsOrigins: (env.CORS_ORIGIN ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
    redisUrl: env.REDIS_URL,
    mediaRateLimit: env.MEDIA_RATE_LIMIT,
    mediaRateWindowMs: env.MEDIA_RATE_WINDOW_MS,
    s3: {
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      bucket: env.S3_BUCKET,
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY
    },
    cdnPublicBaseUrl: env.CDN_PUBLIC_BASE_URL.replace(/\/+$/, ''),
    signedUrlTtlSeconds: env.SIGNED_URL_TTL_SECONDS,
    pusher:
      env.PUSHER_APP_ID && env.PUSHER_KEY && env.PUSHER_SECRET
        ? { appId: env.PUSHER_APP_ID, key: env.PUSHER_KEY, secret: env.PUSHER_SECRET, cluster: env.PUSHER_CLUSTER }
        : undefined
  };
}

/** Scripts (seed, provisioning) only need PostgreSQL. */
export function loadDatabaseUrl(source: NodeJS.ProcessEnv = process.env): string {
  const url = source['DATABASE_URL'];
  if (!url || !/^postgres(ql)?:\/\//.test(url)) throw new Error('DATABASE_URL must be a postgresql:// URL');
  return url;
}
