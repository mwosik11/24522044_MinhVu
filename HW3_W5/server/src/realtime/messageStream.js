import { ROOM_IDS } from '../data/rooms.js';
import { toMessagePayload } from '../models/Message.js';

// Scoped pipeline: only INSERTS into our two rooms are streamed (updates/deletes/other rooms are ignored server-side).
export const MESSAGE_PIPELINE = [
  { $match: { operationType: 'insert', 'fullDocument.roomId': { $in: [...ROOM_IDS] } } },
];

const DEFAULT_RETRY_DELAYS_MS = [1000, 2000, 5000, 10000, 30000];

// Watches the messages collection and hands every new message to `publish` (→ Pusher).
// Resilience: on error the stream is closed and reopened with exponential backoff, resuming after the last
// processed event so no message is lost; after 3 failed resumes it starts fresh (resume token may be stale).
// `watch` is injected: Message.watch in production, a fake EventEmitter in tests.
export function startMessageStream({ watch, publish, retryDelaysMs = DEFAULT_RETRY_DELAYS_MS, logger = console }) {
  let stream = null;
  let resumeToken = null;
  let failures = 0;
  let closed = false;
  let retryTimer = null;

  const open = () => {
    if (closed) return;
    stream = watch(MESSAGE_PIPELINE, resumeToken ? { resumeAfter: resumeToken } : {});

    stream.on('change', async (change) => {
      resumeToken = change._id;
      failures = 0;
      try {
        await publish(toMessagePayload(change.fullDocument));
      } catch (err) {
        // A Pusher hiccup must never kill the stream
        logger.error('[stream] publish failed:', err.message);
      }
    });

    stream.on('error', (err) => {
      if (err?.code === 40573) {
        logger.error('[stream] Change Streams need a replica set (MongoDB Atlas, or local mongod with --replSet).');
      } else {
        logger.error('[stream] error:', err?.message ?? err);
      }
      Promise.resolve(stream.close?.()).catch(() => {});
      failures += 1;
      if (failures >= 3) resumeToken = null;
      const delay = retryDelaysMs[Math.min(failures - 1, retryDelaysMs.length - 1)];
      retryTimer = setTimeout(open, delay);
    });
  };

  open();

  return {
    async close() {
      closed = true;
      clearTimeout(retryTimer);
      await stream?.close?.();
    },
  };
}