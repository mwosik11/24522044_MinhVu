import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { createTokenVerifier } from './config/firebaseAdmin.js';
import { createApp } from './app.js';
import { Message } from './models/Message.js';
import { createPusher } from './config/pusher.js';

await connectDb(env.mongoUri);
await Message.init();

const app = createApp({
  clientOrigins: env.clientOrigins,
  verifyIdToken: createTokenVerifier(env.firebaseProjectId),
  pusher: createPusher(env.pusher),
});

// Express 5: listen errors (e.g. EADDRINUSE) are passed to this callback.
app.listen(env.port, (error) => {
  if (error) throw error;
  console.info(`[api] listening on http://localhost:${env.port}`);
});