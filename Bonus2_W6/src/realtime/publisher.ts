import Pusher from 'pusher';

export type ContentCollection = 'posts' | 'reels' | 'streaks';

export interface RealtimeEvent {
  collection: ContentCollection;
  operation: 'insert' | 'update' | 'replace';
  id: string;
  document: Record<string, unknown> | null;
  emittedAt: string;
}

export type ContentPublisher = (event: RealtimeEvent) => Promise<void>;

export const channelFor = (collection: ContentCollection) => `content-${collection}`;
export const CONTENT_EVENT = 'content-changed';
/** Pusher rejects payloads above 10 KB; oversized documents are sent as an id-only delta for the client to refetch. */
export const MAX_PUSHER_PAYLOAD_BYTES = 10_000;

export function fitPayload(event: RealtimeEvent): RealtimeEvent {
  return Buffer.byteLength(JSON.stringify(event)) <= MAX_PUSHER_PAYLOAD_BYTES ? event : { ...event, document: null };
}

export interface PusherConfig { appId: string; key: string; secret: string; cluster: string }

export function createPusherPublisher(config: PusherConfig): ContentPublisher {
  const pusher = new Pusher({ ...config, useTLS: true });
  return async (event) => {
    await pusher.trigger(channelFor(event.collection), CONTENT_EVENT, fitPayload(event));
  };
}

/** Used when Pusher is not configured: Change Streams keep running and deltas are only logged. */
export function createLoggingPublisher(log: (message: string) => void = console.warn): ContentPublisher {
  return async (event) => {
    log(`[change-stream:${event.collection}] ${event.operation} ${event.id} (Pusher not configured)`);
  };
}
