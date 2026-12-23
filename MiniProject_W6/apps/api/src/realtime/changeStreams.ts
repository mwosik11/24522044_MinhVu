import type { RealtimeCollection, RealtimeEvent } from '@s3t/contracts';
import type { Publisher } from './publisher.js';

export interface ChangeEventLike { _id: unknown; operationType: string; documentKey?: { _id?: unknown }; fullDocument?: Record<string, unknown> | null }
export interface ChangeStreamLike extends AsyncIterable<ChangeEventLike> { close(): Promise<void> }
export interface WatchSource { collection: RealtimeCollection; open(resumeAfter?: unknown): ChangeStreamLike }

export const PIPELINE = [{ $match: { operationType: { $in: ['insert', 'update', 'replace'] } } }];
const NON_RESUMABLE = new Set([280, 286]);

function jsonSafe(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (value && typeof value === 'object') {
    if (typeof (value as { toHexString?: unknown }).toHexString === 'function') return String(value);
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key === '_id' ? 'id' : key, jsonSafe(inner)]));
  }
  return value;
}

/** Fields that are never broadcast (they identify a signer and are not needed by any client). */
const PRIVATE_FIELDS = new Set(['uid']);

export function toRealtimeEvent(collection: RealtimeCollection, change: ChangeEventLike, now = new Date()): RealtimeEvent | null {
  if (!['insert', 'update', 'replace'].includes(change.operationType)) return null;
  const id = change.documentKey?._id ?? change.fullDocument?.['_id'];
  if (id === undefined) return null;
  const document = change.fullDocument
    ? (Object.fromEntries(Object.entries(jsonSafe(change.fullDocument) as Record<string, unknown>).filter(([key]) => !PRIVATE_FIELDS.has(key))) as Record<string, unknown>)
    : null;
  return { collection, operation: change.operationType as RealtimeEvent['operation'], id: String(id), document, emittedAt: now.toISOString() };
}

export interface BridgeOptions {
  sources: WatchSource[];
  publish: Publisher;
  logger?: Pick<Console, 'error' | 'warn'>;
  initialBackoffMs?: number;
  maxBackoffMs?: number;
  publishAttempts?: number;
}

/**
 * fullDocument Change Stream listeners piped to Pusher. The resume token advances only after delivery,
 * a failing publish is retried a bounded number of times then dropped (no poison-event stall),
 * an expired token restarts from "now", reconnects back off exponentially, close() stops everything.
 */
export function startChangeStreams(options: BridgeOptions) {
  const logger = options.logger ?? console;
  const initial = options.initialBackoffMs ?? 1_000;
  const max = options.maxBackoffMs ?? 30_000;
  const attempts = options.publishAttempts ?? 3;
  const stats = { delivered: 0, dropped: 0, reconnects: 0 };
  const open = new Set<ChangeStreamLike>();
  const wakers = new Set<() => void>();
  let stopped = false;

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (stopped) return resolve();
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        wakers.delete(done);
        resolve();
      }
      wakers.add(done);
    });

  async function deliver(event: RealtimeEvent) {
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        await options.publish(event);
        stats.delivered += 1;
        return;
      } catch (error) {
        if (attempt === attempts || stopped) {
          stats.dropped += 1;
          logger.error(`[change-stream:${event.collection}] dropped ${event.operation} ${event.id}:`, (error as Error).message);
          return;
        }
        await sleep(200 * attempt);
      }
    }
  }

  async function run(source: WatchSource) {
    let token: unknown;
    let backoff = initial;
    while (!stopped) {
      let stream: ChangeStreamLike | undefined;
      try {
        stream = source.open(token);
        open.add(stream);
        for await (const change of stream) {
          if (stopped) break;
          const event = toRealtimeEvent(source.collection, change);
          if (event) await deliver(event);
          token = change._id;
          backoff = initial;
        }
      } catch (error) {
        if (!stopped) {
          const code = (error as { code?: unknown }).code;
          if (typeof code === 'number' && NON_RESUMABLE.has(code)) {
            logger.warn(`[change-stream:${source.collection}] resume token expired; restarting from now`);
            token = undefined;
          }
          logger.error(`[change-stream:${source.collection}] failed; reconnecting in ${backoff} ms:`, (error as Error).message);
        }
      } finally {
        if (stream) {
          open.delete(stream);
          await stream.close().catch(() => undefined);
        }
      }
      if (stopped) break;
      stats.reconnects += 1;
      await sleep(backoff);
      backoff = Math.min(backoff * 2, max);
    }
  }

  const tasks = options.sources.map(run);
  return {
    stats: () => ({ ...stats }),
    async close() {
      stopped = true;
      for (const wake of [...wakers]) wake();
      await Promise.all([...open].map((stream) => stream.close().catch(() => undefined)));
      await Promise.all(tasks);
    }
  };
}
