import { createClient } from 'redis';

export type RedisClient = ReturnType<typeof createClient>;

export async function connectRedis(url: string): Promise<RedisClient> {
  const client = createClient({ url });
  // Never log the URL: it may embed a password.
  client.on('error', (error: Error) => console.error('[redis] client error:', error.message));
  await client.connect();
  return client;
}
