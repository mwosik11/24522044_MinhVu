import { config as loadEnv } from 'dotenv';

// One .env at the capstone root serves every workspace (a local apps/api/.env still wins).
loadEnv({ path: ['.env', '../../.env'], quiet: true });
import * as Sentry from '@sentry/node';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { closeMongo, connectMongo } from './db/mongo.js';
import { createFirebaseVerifier, createRequireAdmin, createRequireAuth } from './middleware/auth.js';
import { startChangeStreams } from './realtime/changeStreams.js';
import { mongoWatchSources } from './realtime/mongoSources.js';
import { createLogPublisher, createPusherPublisher } from './realtime/publisher.js';
import { createS3MediaSigner } from './services/mediaSigner.js';
import { ensureIndexes, mongoRepository } from './services/mongoRepository.js';

async function main(): Promise<void> {
  const config = loadConfig();
  if (config.sentryDsn) Sentry.init({ dsn: config.sentryDsn, environment: config.nodeEnv, tracesSampleRate: 0.2 });

  let stage = 'MongoDB replica set (MONGODB_URI)';
  let streams: ReturnType<typeof startChangeStreams> | undefined;
  try {
    const mongoose = await connectMongo(config.mongodbUri);
    await ensureIndexes();
    stage = 'API startup';
    streams = startChangeStreams({
      sources: mongoWatchSources(mongoose.connection),
      publish: config.pusher ? createPusherPublisher(config.pusher) : createLogPublisher()
    });

    const app = createApp({
      repository: mongoRepository,
      requireAuth: createRequireAuth(await createFirebaseVerifier(config.firebaseProjectId)),
      requireAdmin: createRequireAdmin(config.adminUids),
      storage: config.storage ? { signer: createS3MediaSigner(config.storage), cdnPublicBaseUrl: config.storage.cdnPublicBaseUrl, ttlSeconds: config.storage.ttlSeconds } : undefined,
      corsOrigins: config.corsOrigins,
      trustProxy: config.trustProxy,
      realtime: config.pusher ? 'pusher' : 'log-only',
      ...(config.sentryDsn ? { onError: (error: unknown) => Sentry.captureException(error) } : {})
    });

    const server = app.listen(config.port, config.host, () => console.warn(`[api] listening on http://${config.host}:${config.port}`));
    let closing = false;
    const shutdown = (signal: string) => {
      if (closing) return;
      closing = true;
      console.warn(`[api] ${signal}: shutting down`);
      server.close(() => {
        void Promise.allSettled([streams?.close(), closeMongo(), Sentry.close(2_000)]).finally(() => process.exit(0));
      });
      setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    await streams?.close();
    await closeMongo().catch(() => undefined);
    const message = (error instanceof Error ? error.message : String(error)).split('\n').filter(Boolean).at(-1);
    throw new Error(`could not start (${stage}): ${message}`, { cause: error });
  }
}

main().catch((error: unknown) => {
  console.error('[startup]', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
