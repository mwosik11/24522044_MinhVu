import type { CreatePostInput } from '../../../shared/postContract';
import type { QueuedPost } from '../types/post';

const DEFAULT_DATABASE_NAME = 'bonus1-w6-offline';
const DATABASE_VERSION = 1;
const STORE_NAME = 'post-outbox';

export interface OfflinePostQueue {
  enqueue(input: CreatePostInput, createdAt?: string, authorUid?: string): Promise<QueuedPost>;
  list(): Promise<QueuedPost[]>;
  remove(clientRequestId: string): Promise<void>;
  recordFailure(clientRequestId: string, message: string, needsAttention?: boolean): Promise<void>;
  /** Clears the needs-attention flag so an explicit user retry replays the entry again. */
  markForRetry(clientRequestId: string): Promise<void>;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed.'));
  });
}

export function createOfflinePostQueue(databaseName = DEFAULT_DATABASE_NAME): OfflinePostQueue {
  let databasePromise: Promise<IDBDatabase> | null = null;

  const openDatabase = () => {
    if (databasePromise) return databasePromise;

    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(databaseName, DATABASE_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          const store = database.createObjectStore(STORE_NAME, { keyPath: 'clientRequestId' });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Could not open IndexedDB.'));
      request.onblocked = () => reject(new Error('IndexedDB upgrade is blocked by another open tab.'));
    });

    return databasePromise;
  };

  return {
    async enqueue(input, createdAt = new Date().toISOString(), authorUid) {
      const database = await openDatabase();
      const entry: QueuedPost = {
        clientRequestId: input.clientRequestId,
        caption: input.caption,
        mediaUrl: input.mediaUrl ?? null,
        createdAt,
        attempts: 0,
        lastError: null,
        needsAttention: false,
        ...(authorUid ? { authorUid } : {}),
      };
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const done = transactionDone(transaction);
      await requestResult(transaction.objectStore(STORE_NAME).put(entry));
      await done;
      return entry;
    },

    async list() {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readonly');
      const done = transactionDone(transaction);
      const entries = await requestResult(transaction.objectStore(STORE_NAME).getAll() as IDBRequest<QueuedPost[]>);
      await done;
      return entries.sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    },

    async remove(clientRequestId) {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const done = transactionDone(transaction);
      await requestResult(transaction.objectStore(STORE_NAME).delete(clientRequestId));
      await done;
    },

    async recordFailure(clientRequestId, message, needsAttention = false) {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const done = transactionDone(transaction);
      const store = transaction.objectStore(STORE_NAME);
      const existing = await requestResult(store.get(clientRequestId) as IDBRequest<QueuedPost | undefined>);
      if (existing) {
        store.put({ ...existing, attempts: existing.attempts + 1, lastError: message, needsAttention });
      }
      await done;
    },

    async markForRetry(clientRequestId) {
      const database = await openDatabase();
      const transaction = database.transaction(STORE_NAME, 'readwrite');
      const done = transactionDone(transaction);
      const store = transaction.objectStore(STORE_NAME);
      const existing = await requestResult(store.get(clientRequestId) as IDBRequest<QueuedPost | undefined>);
      if (existing) store.put({ ...existing, needsAttention: false });
      await done;
    },
  };
}

export const offlinePostQueue = createOfflinePostQueue();
