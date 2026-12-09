import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { createApp } from './app.js';
import { EvidenceReel } from './models/EvidenceReel.js';
import { AppealSignature } from './models/AppealSignature.js';

await connectDb(env.mongoUri);

// Make sure the unique index { reelId, voterHash } is BUILT before accepting requests;
// otherwise the very first concurrent requests could slip through and create duplicate signatures.
await Promise.all([EvidenceReel.init(), AppealSignature.init()]);

const app = createApp(env);

// Express 5: listen errors (e.g. EADDRINUSE) are passed to this callback.
app.listen(env.port, (error) => {
  if (error) throw error;
  console.info(`[api] listening on http://localhost:${env.port}`);
});