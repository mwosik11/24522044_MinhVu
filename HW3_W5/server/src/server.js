import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';
import { createTokenVerifier } from './config/firebaseAdmin.js';
import { createPusher } from './config/pusher.js';
import { createApp } from './app.js';
import { Message } from './models/Message.js';
import { channelForRoom, MESSAGE_EVENT } from './data/rooms.js';
import { startMessageStream } from './realtime/messageStream.js';

await connectDb(env.mongoUri);
await Message.init();

const pusher = createPusher(env.pusher);
const app = createApp({
  clientOrigins: env.clientOrigins,
  verifyIdToken: createTokenVerifier(env.firebaseProjectId),
  pusher,
});

// MongoDB insert → Change Stream → Pusher private channel of that room
const stream = startMessageStream({
  watch: (pipeline, options) => Message.watch(pipeline, options),
  publish: (message) => pusher.trigger(channelForRoom(message.roomId), MESSAGE_EVENT, message),
});

const server = app.listen(env.port, (error) => {
  if (error) throw error;
  console.info(`[api] listening on http://localhost:${env.port}`);
});

// Graceful shutdown (Render/Railway send SIGTERM on redeploy)
async function shutdown(signal) {
  console.info(`[api] ${signal} received, shutting down`);
  server.close();
  await stream.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);