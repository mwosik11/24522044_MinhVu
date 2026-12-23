import 'dotenv/config';
import { createApp, type DependencyHealth } from './app.js';
import { loadConfig } from './config/env.js';
import { closeMongo, connectMongo } from './db/mongo.js';
import { createPrismaClient } from './db/prisma.js';
import { connectRedis, type RedisClient } from './db/redis.js';
import { createFirebaseAuth, createFirebaseVerifier } from './middleware/firebaseAuth.js';
import { startChangeStreamBridge, type BridgeHandle } from './realtime/changeStreamBridge.js';
import { mongoWatchSources } from './realtime/mongoSources.js';
import { createLoggingPublisher, createPusherPublisher } from './realtime/publisher.js';
import { createAuditLog } from './services/auditLog.js';
import { ensureContentIndexes, mongoContentRepository } from './services/contentRepository.js';
import { createFailClosedQuota, createMemoryMediaQuota, createRedisMediaQuota } from './services/mediaRateLimiter.js';
import { createS3MediaSigner } from './services/mediaSigner.js';
import { createRbacService } from './services/rbac.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const prisma = createPrismaClient(config.databaseUrl);
  let redis: RedisClient | undefined;
  let bridge: BridgeHandle | undefined;

  const closeAll = async () => {
    await bridge?.close();
    await Promise.allSettled([closeMongo(), redis?.isOpen ? redis.quit() : undefined, prisma.$disconnect()]);
  };

  try {
    await prisma.$connect();
    const mongoose = await connectMongo(config.mongodbUri);
    await ensureContentIndexes();
    if (config.redisUrl) redis = await connectRedis(config.redisUrl);

    const quotaOptions = { limit: config.mediaRateLimit, windowMs: config.mediaRateWindowMs };
    const mediaQuota = redis
      ? createRedisMediaQuota(redis, quotaOptions)
      : config.nodeEnv === 'production'
        ? createFailClosedQuota()
        : createMemoryMediaQuota(quotaOptions);
    if (!redis) console.warn('[media] REDIS_URL not set: using the in-memory DEVELOPMENT quota (single process only)');

    const publish = config.pusher ? createPusherPublisher(config.pusher) : createLoggingPublisher();
    bridge = startChangeStreamBridge({ sources: mongoWatchSources(mongoose.connection), publish });

    const health = async (): Promise<DependencyHealth> => {
      const [postgres, redisState] = await Promise.all([
        prisma.$queryRaw`SELECT 1`.then(() => 'up' as const, () => 'down' as const),
        redis ? redis.ping().then(() => 'up' as const, () => 'down' as const) : Promise.resolve('disabled' as const)
      ]);
      return { postgres, mongodb: mongoose.connection.readyState === 1 ? 'up' : 'down', redis: redisState, pusher: config.pusher ? 'up' : 'disabled' };
    };

    const app = createApp({
      authenticate: createFirebaseAuth(await createFirebaseVerifier(config.firebaseProjectId)),
      rbac: createRbacService(prisma),
      contentRepository: mongoContentRepository,
      auditLog: createAuditLog(prisma),
      mediaQuota,
      mediaSigner: createS3MediaSigner(config.s3),
      corsOrigins: config.corsOrigins,
      cdnPublicBaseUrl: config.cdnPublicBaseUrl,
      signedUrlTtlSeconds: config.signedUrlTtlSeconds,
      health
    });

    const server = app.listen(config.port, config.host, () => {
      console.warn(`[api] listening on http://${config.host}:${config.port}`);
    });

    let shuttingDown = false;
    const shutdown = (signal: string) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.warn(`[api] ${signal}: shutting down`);
      server.close(() => {
        void closeAll().finally(() => process.exit(0));
      });
      setTimeout(() => process.exit(1), 10_000).unref();
    };
    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
  } catch (error) {
    await closeAll();
    throw error;
  }
}

main().catch((error: unknown) => {
  console.error('[startup] failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
