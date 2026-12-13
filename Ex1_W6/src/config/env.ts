import { z } from 'zod'

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5001),
  CORS_ORIGIN: z.url().default('http://localhost:5173'),

  MONGODB_URI: z.string().startsWith('mongodb', { error: 'MONGODB_URI must be a MongoDB connection string' }),

  FIREBASE_PROJECT_ID: z.string().min(1),
  FIREBASE_CLIENT_EMAIL: z.email(),
  // .env files store the key on one line with literal "\n" sequences
  FIREBASE_PRIVATE_KEY: z
    .string()
    .includes('BEGIN PRIVATE KEY', { error: 'FIREBASE_PRIVATE_KEY looks malformed' })
    .transform((key) => key.replace(/\\n/g, '\n')),

  R2_ACCOUNT_ID: z.string().min(1),
  R2_ACCESS_KEY_ID: z.string().min(1),
  R2_SECRET_ACCESS_KEY: z.string().min(1),
  R2_BUCKET: z.string().min(1),
  CDN_BASE_URL: z
    .url()
    .refine((url) => !url.endsWith('/'), { error: 'CDN_BASE_URL must not end with a slash' }),
  UPLOAD_URL_TTL_SECONDS: z.coerce.number().int().min(30).max(300).default(300),
})

export type Env = z.infer<typeof EnvSchema>

/** Parses process.env once at startup and fails fast with a readable report. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source)
  if (!parsed.success) {
    throw new Error(`Invalid server environment (see .env.example):\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}