// Read environment variables once and fail fast if any are missing (never hardcode secrets).
const REQUIRED_KEYS = ['MONGODB_URI'];

for (const key of REQUIRED_KEYS) {
  if (!process.env[key]) {
    throw new Error(`[env] Missing ${key}. Copy .env.example to .env and fill it in.`);
  }
}

export const env = Object.freeze({
  port: Number(process.env.PORT ?? 4100),
  mongoUri: process.env.MONGODB_URI,
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5174',
});