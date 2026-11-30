// [LAB5][Ex 2.2] Watch inserts on the messages collection → broadcast via Pusher, auto-reconnect with backoff
import { Message } from '../models/Message.js';
import { CHAT_EVENT, getPusher } from './pusher.js';
import { toMessageDto } from './messageDto.js';

export function startMessageStream({ baseDelayMs = 1000, maxDelayMs = 30_000 } = {}) {
  let stream = null;
  let stopped = false;
  let delay = baseDelayMs;

  const open = () => {
    stream = Message.watch([{ $match: { operationType: 'insert' } }]);
    console.log('[stream] watching messages');

    stream.on('change', async (change) => {
      delay = baseDelayMs;
      const doc = change.fullDocument;
      try {
        await getPusher().trigger(`room-${doc.roomId}`, CHAT_EVENT, toMessageDto(doc));
      } catch (err) {
        console.error('[pusher] trigger failed:', err.message);
      }
    });

    stream.on('error', (err) => {
      console.error('[stream] error:', err.message);
      stream.close().catch(() => {});
      if (stopped) return;
      setTimeout(open, delay);
      delay = Math.min(delay * 2, maxDelayMs);
    });
  };

  open();
  return () => {
    stopped = true;
    stream?.close().catch(() => {});
  };
}