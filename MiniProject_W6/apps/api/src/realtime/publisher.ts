import Pusher from 'pusher';
import { REALTIME_CHANNELS, REALTIME_EVENT, type RealtimeEvent } from '@s3t/contracts';

export type Publisher = (event: RealtimeEvent) => Promise<void>;

/** Pusher rejects payloads above 10 KB: oversized documents travel as an id-only delta (clients refetch). */
export const MAX_PAYLOAD_BYTES = 10_000;
export const fitPayload = (event: RealtimeEvent): RealtimeEvent =>
  Buffer.byteLength(JSON.stringify(event)) <= MAX_PAYLOAD_BYTES ? event : { ...event, document: null };

export function createPusherPublisher(config: { appId: string; key: string; secret: string; cluster: string }): Publisher {
  const pusher = new Pusher({ ...config, useTLS: true });
  return async (event) => {
    await pusher.trigger(REALTIME_CHANNELS[event.collection], REALTIME_EVENT, fitPayload(event));
  };
}

export function createLogPublisher(log: (line: string) => void = console.warn): Publisher {
  return async (event) => log(`[change-stream:${event.collection}] ${event.operation} ${event.id} (Pusher not configured)`);
}
