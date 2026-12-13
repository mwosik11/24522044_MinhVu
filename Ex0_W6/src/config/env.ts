import { z } from 'zod'

// Only VITE_-prefixed variables are exposed to the client bundle.
// Secrets (Pusher secret, Firebase Admin key, ...) must NEVER live here.
const EnvSchema = z.object({
  VITE_FIREBASE_API_KEY: z.string().min(1),
  VITE_FIREBASE_AUTH_DOMAIN: z.string().min(1),
  VITE_FIREBASE_PROJECT_ID: z.string().min(1),
  VITE_FIREBASE_APP_ID: z.string().min(1),
  VITE_PUSHER_KEY: z.string().min(1),
  VITE_PUSHER_CLUSTER: z.string().min(1),
  VITE_API_BASE_URL: z.string().default(''),
})

const parsed = EnvSchema.safeParse(import.meta.env)

if (!parsed.success) {
  throw new Error(
    `Invalid .env configuration (copy .env.example to .env):\n${z.prettifyError(parsed.error)}`,
  )
}

export const env = parsed.data