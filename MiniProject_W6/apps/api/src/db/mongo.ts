import mongoose from 'mongoose';

/** Change Streams and multi-document transactions both need a replica set (Atlas clusters are). */
export function isReplicaSet(hello: Record<string, unknown>): boolean {
  return typeof hello['setName'] === 'string' || hello['msg'] === 'isdbgrid';
}

export async function connectMongo(uri: string): Promise<typeof mongoose> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  const db = mongoose.connection.db;
  if (!db) throw new Error('MongoDB connection has no database handle');
  const hello = await db.admin().command({ hello: 1 });
  if (!isReplicaSet(hello)) {
    await mongoose.disconnect();
    throw new Error('MONGODB_URI must point to a replica set (MongoDB Atlas or a local rs0): Change Streams and transactions need it');
  }
  return mongoose;
}

export const closeMongo = () => mongoose.disconnect();
