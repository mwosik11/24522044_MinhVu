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

/** $connect() is lazy with driver adapters: run one query to prove PostgreSQL answers. */
async function startupPrisma(prisma: ReturnType<typeof createPrismaClient>): Promise<void> {
  await prisma.$executeRawUnsafe('SELECT 1');
}

async function main(): Promise<void> {
  const config = loadConfig();
  const prisma = createPrismaClient(config.databaseUrl);
  let redis: RedisClient | undefined;
  let bridge: BridgeHandle | undefined;

  // Which dependency is being contacted, so a startup failure names it instead of a bare driver error.
  let stage = 'PostgreSQL (DATABASE_URL)';

  const closeAll = async () => {
    await bridge?.close();
    await Promise.allSettled([closeMongo(), redis?.isOpen ? redis.quit() : undefined, prisma.$disconnect()]);
  };

  try {
    await startupPrisma(prisma);
    stage = 'MongoDB replica set (MONGODB_URI)';
    const mongoose = await connectMongo(config.mongodbUri);
    await ensureContentIndexes();
    stage = 'Redis (REDIS_URL)';
    if (config.redisUrl) redis = await connectRedis(config.redisUrl);
    stage = 'API startup';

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
    throw new StartupError(stage, error);
  }
}

class StartupError extends Error {
  constructor(readonly stage: string, cause: unknown) {
    // Driver errors can span many lines (Prisma prints an invocation banner): keep the last informative line.
    const text = cause instanceof Error ? cause.message : String(cause);
    super(text.split('\n').map((line) => line.trim()).filter(Boolean).at(-1) ?? text);
    this.name = 'StartupError';
  }
}

main().catch((error: unknown) => {
  if (error instanceof StartupError) {
    console.error(`[startup] could not reach ${error.stage}: ${error.message}`);
    if (error.stage !== 'API startup') {
      console.error(
        '[startup] Local services run in Docker: start Docker Desktop, then `docker compose up -d` and wait until `docker compose ps` shows "healthy".'
      );
    }
  } else {
    // Invalid configuration (loadConfig) lands here; its message lists the variables, never their values.
    console.error('[startup] failed:', error instanceof Error ? error.message : error);
  }
  process.exitCode = 1;
});
