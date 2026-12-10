import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { createApp } from './app.js';
import { EvidenceReel } from './models/EvidenceReel.js';
import { AppealDraft } from './models/AppealDraft.js';

await connectDb(env.mongoUri);
await Promise.all([EvidenceReel.init(), AppealDraft.init()]);

const app = createApp(env);

// Express 5: listen errors (e.g. EADDRINUSE) are passed to this callback.
app.listen(env.port, (error) => {
  if (error) throw error;
  console.info(`[api] listening on http://localhost:${env.port}`);
});