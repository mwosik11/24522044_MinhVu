import { loadEnv, type Env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { createFirebaseTokenVerifier } from './lib/firebaseAdmin.js';
import { createCloudinarySigner, createR2Signer, type MediaSigner } from './lib/storage.js';
import { createPusherPublisher, noopPublisher, type FeedPublisher } from './lib/publisher.js';
import { mongoPostRepository } from './models/postRepository.js';

function buildSigner(env: Env): MediaSigner {
  if (env.STORAGE_PROVIDER === 'cloudinary') {
    return createCloudinarySigner({
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
    });
  }
  return createR2Signer({
    bucket: env.R2_BUCKET,
    cdnBaseUrl: env.CDN_BASE_URL,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    accountId: env.R2_ACCOUNT_ID,
    endpoint: env.R2_ENDPOINT,
    region: env.R2_REGION,
  });
}

function buildPublisher(env: Env): FeedPublisher {
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = env;
  if (PUSHER_APP_ID && PUSHER_KEY && PUSHER_SECRET && PUSHER_CLUSTER) {
    return createPusherPublisher({
      appId: PUSHER_APP_ID,
      key: PUSHER_KEY,
      secret: PUSHER_SECRET,
      cluster: PUSHER_CLUSTER,
    });
  }
  console.warn('[pusher] not configured: live feed deltas are disabled');
  return noopPublisher;
}

async function main(): Promise<void> {
  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI);

  const app = createApp({
    verifyToken: createFirebaseTokenVerifier(env.FIREBASE_PROJECT_ID),
    signer: buildSigner(env),
    repo: mongoPostRepository,
    publisher: buildPublisher(env),
    allowedOrigins: env.CLIENT_ORIGIN,
  });

  const server = app.listen(env.PORT, () => {
    console.info(`[api] listening on http://localhost:${env.PORT} (storage: ${env.STORAGE_PROVIDER})`);
  });

  const shutdown = (signal: string) => {
    console.info(`[api] ${signal} received, shutting down`);
    server.close(() => {
      void disconnectDatabase().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err: unknown) => {
  console.error('[api] failed to start:', err instanceof Error ? err.message : err);
  process.exit(1);
});