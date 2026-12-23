import mongoose from 'mongoose';
import { CHANGE_STREAM_PIPELINE, type ChangeStreamLike, type WatchSource } from './changeStreamBridge.js';
import type { ContentCollection } from './publisher.js';

const COLLECTIONS: ContentCollection[] = ['posts', 'reels', 'streaks'];

/** Native driver Change Streams with fullDocument: 'updateLookup' on the three content collections. */
export function mongoWatchSources(connection: mongoose.Connection = mongoose.connection): WatchSource[] {
  const db = connection.db;
  if (!db) throw new Error('MongoDB must be connected before starting Change Streams');
  return COLLECTIONS.map((collection) => ({
    collection,
    open: (resumeAfter) =>
      db.collection(collection).watch(CHANGE_STREAM_PIPELINE, {
        fullDocument: 'updateLookup',
        ...(resumeAfter ? { resumeAfter: resumeAfter as mongoose.mongo.ResumeToken } : {})
      }) as unknown as ChangeStreamLike
  }));
}
