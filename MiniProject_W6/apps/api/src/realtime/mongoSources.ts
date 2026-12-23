import mongoose from 'mongoose';
import type { RealtimeCollection } from '@s3t/contracts';
import { PIPELINE, type ChangeStreamLike, type WatchSource } from './changeStreams.js';

const COLLECTIONS: RealtimeCollection[] = ['posts', 'reels', 'streaks', 'petitions'];

export function mongoWatchSources(connection: mongoose.Connection = mongoose.connection): WatchSource[] {
  const db = connection.db;
  if (!db) throw new Error('Connect MongoDB before starting Change Streams');
  return COLLECTIONS.map((collection) => ({
    collection,
    open: (resumeAfter) =>
      db.collection(collection).watch(PIPELINE, {
        fullDocument: 'updateLookup',
        ...(resumeAfter ? { resumeAfter: resumeAfter as mongoose.mongo.ResumeToken } : {})
      }) as unknown as ChangeStreamLike
  }));
}
