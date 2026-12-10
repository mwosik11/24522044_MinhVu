// Read environment variables once and fail fast if any are missing (never hardcode secrets).
const REQUIRED_KEYS = [
  'MONGODB_URI',
  'FIREBASE_PROJECT_ID',
  'PUSHER_APP_ID',
  'PUSHER_KEY',
  'PUSHER_SECRET',
  'PUSHER_CLUSTER',
];

const missing = REQUIRED_KEYS.filter((key) => !process.env[key]);
if (missing.length > 0) {
  throw new Error(`[env] Missing ${missing.join(', ')}. Copy .env.example to .env and fill it in.`);
}

export const env = Object.freeze({
  port: Number(process.env.PORT ?? 4200),
  mongoUri: process.env.MONGODB_URI,
  // Comma-separated list, e.g. "http://localhost:5175,https://hw3-chat.vercel.app"
  clientOrigins: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5175').split(',').map((o) => o.trim()),
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID,
  pusher: {
    appId: process.env.PUSHER_APP_ID,
    key: process.env.PUSHER_KEY,
    secret: process.env.PUSHER_SECRET,
    cluster: process.env.PUSHER_CLUSTER,
  },
});