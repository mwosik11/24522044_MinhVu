import { z } from 'zod';

const optionalString = z
  .string()
  .trim()
  .transform((v) => (v === '' ? undefined : v))
  .optional();

const BaseEnv = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z
    .string()
    .min(1)
    .transform((v) => v.split(',').map((o) => o.trim()).filter(Boolean)),
  MONGODB_URI: z.string().min(1),
  FIREBASE_PROJECT_ID: z.string().min(1),
  PUSHER_APP_ID: optionalString,
  PUSHER_KEY: optionalString,
  PUSHER_SECRET: optionalString,
  PUSHER_CLUSTER: optionalString,
});

const R2Env = z.object({
  STORAGE_PROVIDER: z.literal('r2'),
  R2_ACCOUNT_ID: optionalString,
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET: z.string().min(1),
  R2_ENDPOINT: optionalString,
  R2_REGION: z.string().default('auto'),
  CDN_BASE_URL: z.url().transform((v) => v.replace(/\/+$/, '')),
});

const CloudinaryEnv = z.object({
  STORAGE_PROVIDER: z.literal('cloudinary'),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
});

export const EnvSchema = z.intersection(
  BaseEnv,
  z.discriminatedUnion('STORAGE_PROVIDER', [R2Env, CloudinaryEnv]),
);

export type Env = z.infer<typeof EnvSchema>;

/** Parse process.env once at boot; fail fast with a readable list of problems. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return parsed.data;
}