import mongoose from 'mongoose';

/** Change Streams need an oplog: a replica set or a sharded cluster (mongos). */
export function supportsChangeStreams(hello: Record<string, unknown>): boolean {
  return typeof hello['setName'] === 'string' || hello['msg'] === 'isdbgrid';
}

export async function connectMongo(uri: string): Promise<typeof mongoose> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection has no database handle');
  const hello = await db.admin().command({ hello: 1 });
  if (!supportsChangeStreams(hello)) {
    await mongoose.disconnect();
    throw new Error('MONGODB_URI must point to a MongoDB replica set or sharded cluster (Change Streams need an oplog).');
  }
  return mongoose;
}

export async function closeMongo(): Promise<void> {
  await mongoose.disconnect();
}
