import type { ContentCollection, ContentPublisher, RealtimeEvent } from './publisher.js';

/** Minimal shape of a MongoDB change event that the bridge relies on. */
export interface ChangeEventLike {
  _id: unknown;
  operationType: string;
  documentKey?: { _id?: unknown };
  fullDocument?: Record<string, unknown> | null;
}
export interface ChangeStreamLike extends AsyncIterable<ChangeEventLike> { close(): Promise<void> }

export interface WatchSource {
  collection: ContentCollection;
  /** Opens a stream, resuming after the last delivered event when a token is given. */
  open(resumeAfter?: unknown): ChangeStreamLike;
}

export interface BridgeOptions {
  sources: WatchSource[];
  publish: ContentPublisher;
  logger?: Pick<Console, 'error' | 'warn'>;
  initialBackoffMs?: number;
  maxBackoffMs?: number;
  publishAttempts?: number;
  publishRetryDelayMs?: number;
}

export interface BridgeHandle {
  close(): Promise<void>;
  stats(): { delivered: number; dropped: number; reconnects: number };
}

const DELIVERED_OPERATIONS = new Set(['insert', 'update', 'replace']);
/** Server codes meaning the resume token can no longer be used (oplog rolled over / fatal stream error). */
const NON_RESUMABLE_CODES = new Set([280, 286]);

export const CHANGE_STREAM_PIPELINE = [{ $match: { operationType: { $in: [...DELIVERED_OPERATIONS] } } }];

function toJsonSafe(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(toJsonSafe);
  if (value && typeof value === 'object') {
    // ObjectId, Decimal128 and friends serialise through their own toString/toJSON.
    if (typeof (value as { toHexString?: unknown }).toHexString === 'function') return String(value);
    const out: Record<string, unknown> = {};
    for (const [key, inner] of Object.entries(value)) out[key === '_id' ? 'id' : key] = toJsonSafe(inner);
    return out;
  }
  return value;
}

export function toRealtimeEvent(collection: ContentCollection, change: ChangeEventLike, now = new Date()): RealtimeEvent | null {
  if (!DELIVERED_OPERATIONS.has(change.operationType)) return null;
  const id = change.documentKey?._id ?? change.fullDocument?.['_id'];
  if (id === undefined) return null;
  return {
    collection,
    operation: change.operationType as RealtimeEvent['operation'],
    id: String(id),
    // fullDocument is null when the document was deleted before the update lookup ran.
    document: change.fullDocument ? (toJsonSafe(change.fullDocument) as Record<string, unknown>) : null,
    emittedAt: now.toISOString()
  };
}

/**
 * One Change Stream per content collection, piped to the publisher.
 * - The resume token advances only after an event was handled, so a reconnect does not skip events.
 * - A publish that keeps failing is retried a bounded number of times and then dropped (logged), so one
 *   poison event cannot stall the feed forever.
 * - Reconnects use bounded exponential backoff; close() interrupts waits and closes open streams.
 */
export function startChangeStreamBridge(options: BridgeOptions): BridgeHandle {
  const logger = options.logger ?? console;
  const initialBackoffMs = options.initialBackoffMs ?? 1_000;
  const maxBackoffMs = options.maxBackoffMs ?? 30_000;
  const publishAttempts = options.publishAttempts ?? 3;
  const publishRetryDelayMs = options.publishRetryDelayMs ?? 250;
  const counters = { delivered: 0, dropped: 0, reconnects: 0 };
  let stopped = false;
  const openStreams = new Set<ChangeStreamLike>();
  const wakers = new Set<() => void>();

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (stopped) return resolve();
      const wake = () => {
        clearTimeout(timer);
        wakers.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, ms);
      wakers.add(wake);
    });

  async function deliver(event: RealtimeEvent): Promise<void> {
    for (let attempt = 1; attempt <= publishAttempts; attempt += 1) {
      try {
        await options.publish(event);
        counters.delivered += 1;
        return;
      } catch (error) {
        if (attempt === publishAttempts || stopped) {
          counters.dropped += 1;
          logger.error(`[change-stream:${event.collection}] dropped ${event.operation} ${event.id} after ${attempt} attempts:`, (error as Error).message);
          return;
        }
        await sleep(publishRetryDelayMs * attempt);
      }
    }
  }

  async function run(source: WatchSource): Promise<void> {
    let resumeToken: unknown;
    let backoffMs = initialBackoffMs;
    while (!stopped) {
      let stream: ChangeStreamLike | undefined;
      try {
        stream = source.open(resumeToken);
        openStreams.add(stream);
        for await (const change of stream) {
          if (stopped) break;
          const event = toRealtimeEvent(source.collection, change);
          if (event) await deliver(event);
          resumeToken = change._id;
          backoffMs = initialBackoffMs;
        }
      } catch (error) {
        if (!stopped) {
          const code = (error as { code?: unknown }).code;
          if (typeof code === 'number' && NON_RESUMABLE_CODES.has(code)) {
            logger.warn(`[change-stream:${source.collection}] resume token is no longer valid; restarting from now`);
            resumeToken = undefined;
          }
          logger.error(`[change-stream:${source.collection}] stream failed; reconnecting in ${backoffMs} ms:`, (error as Error).message);
        }
      } finally {
        if (stream) {
          openStreams.delete(stream);
          await stream.close().catch(() => undefined);
        }
      }
      if (stopped) break;
      counters.reconnects += 1;
      await sleep(backoffMs);
      backoffMs = Math.min(backoffMs * 2, maxBackoffMs);
    }
  }

  const tasks = options.sources.map((source) => run(source));

  return {
    async close() {
      stopped = true;
      for (const wake of [...wakers]) wake();
      await Promise.all([...openStreams].map((stream) => stream.close().catch(() => undefined)));
      await Promise.all(tasks);
    },
    stats: () => ({ ...counters })
  };
}
