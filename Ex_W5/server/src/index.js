// [LAB5][Setup server + Ex 2.2] Entry — Mongoose 8, HTTP server, Change Stream, graceful shutdown
import mongoose from 'mongoose';
import { createApp } from './app.js';
import { startMessageStream } from './realtime/changeStream.js';

const { MONGODB_URI, PORT = 5000 } = process.env;
if (!MONGODB_URI) throw new Error('MONGODB_URI missing — copy .env.example thành .env');

await mongoose.connect(MONGODB_URI);
console.log('[db] connected');

const server = createApp().listen(PORT, () => console.log(`[api] http://localhost:${PORT}`));
const stopStream = startMessageStream();

async function shutdown() {
  stopStream();
  server.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);