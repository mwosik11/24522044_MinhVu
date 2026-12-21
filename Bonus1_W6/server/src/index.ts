import 'dotenv/config';
import mongoose from 'mongoose';
import { createApp } from './app';
import { PostModel } from './models/Post';
import { createPusherBroadcaster } from './realtime/pusher';
import { mongoosePostRepository } from './services/mongoosePostRepository';
import { PostService } from './services/postService';

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required. Copy .env.example to .env and configure it.`);
  return value;
}

const port = Number(process.env.PORT || 4000);

async function start() {
  const mongoUri = requireEnv('MONGODB_URI');
  await mongoose.connect(mongoUri);
  // Build the unique compound index BEFORE accepting writes: without it, two concurrent
  // retries with the same clientRequestId could both insert (no E11000 to recover from).
  await PostModel.init();
  console.info('[api] MongoDB connected; unique index uniq_author_request is ready.');

  const service = new PostService(mongoosePostRepository, createPusherBroadcaster());
  const app = createApp(service);
  const server = app.listen(port, () => {
    console.info(`[api] Bonus1_W6 API listening on http://localhost:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      void mongoose.disconnect().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error: unknown) => {
  console.error('[api] Failed to start:', error);
  process.exitCode = 1;
});
