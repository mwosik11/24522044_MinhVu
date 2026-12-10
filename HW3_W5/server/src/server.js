import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { createApp } from './app.js';

await connectDb(env.mongoUri);
const app = createApp({ clientOrigins: env.clientOrigins });

// Express 5: listen errors (e.g. EADDRINUSE) are passed to this callback.
app.listen(env.port, (error) => {
  if (error) throw error;
  console.info(`[api] listening on http://localhost:${env.port}`);
});