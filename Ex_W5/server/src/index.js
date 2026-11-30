// [LAB5][Setup server] Entry — kết nối Mongoose 8 qua env, không có cờ deprecated
import mongoose from 'mongoose';
import { createApp } from './app.js';

const { MONGODB_URI, PORT = 5001 } = process.env;
if (!MONGODB_URI) throw new Error('MONGODB_URI missing — copy .env.example thành .env');

await mongoose.connect(MONGODB_URI);
console.log('[db] connected');

createApp().listen(PORT, () => console.log(`[api] http://localhost:${PORT}`));