import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

export type Db = PrismaClient;

/** One client per process, created explicitly by the composition root (server or script). */
export function createPrismaClient(databaseUrl: string): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
    // Errors are thrown to the caller (and handled there); logging them here too would print them twice.
    log: ['warn']
  });
}
