import { loadEnv } from './config/env.js';
import { createApp } from './app.js';

try {
  process.loadEnvFile('.env');
} catch {
  /* .env is optional */
}

const env = loadEnv();
const app = createApp({ env });
const server = app.listen(env.PORT, () => {
  console.info(`Bonus4 API on http://localhost:${env.PORT} (${env.NODE_ENV}), CORS: ${env.CLIENT_ORIGINS.join(', ')}`);
});

const shutdown = () => server.close(() => process.exit(0));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);