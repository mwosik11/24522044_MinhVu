// [LAB5][Ex 2.2] Pusher server client — keys read only from process.env
import Pusher from 'pusher';

export const CHAT_EVENT = 'chat-message'; // ONE event name shared by server and client
let client = null;

export function getPusher() {
  if (client) return client;
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;
  if (!PUSHER_APP_ID || !PUSHER_KEY || !PUSHER_SECRET || !PUSHER_CLUSTER) {
    throw new Error('Pusher env vars missing');
  }
  client = new Pusher({ appId: PUSHER_APP_ID, key: PUSHER_KEY, secret: PUSHER_SECRET, cluster: PUSHER_CLUSTER, useTLS: true });
  return client;
}