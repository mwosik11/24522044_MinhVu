import mongoose from 'mongoose';

/** Mongoose 8: no useNewUrlParser/useUnifiedTopology flags, promise API only. */
export async function connectDatabase(uri: string): Promise<typeof mongoose> {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  console.info(`[db] connected to ${conn.connection.name}`);
  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}