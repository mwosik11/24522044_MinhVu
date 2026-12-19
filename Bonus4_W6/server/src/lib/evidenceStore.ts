import { createHash, randomUUID } from 'node:crypto';
import type { ImageType } from '../security/magicBytes.js';

export interface StoredEvidence {
  id: string;
  type: ImageType;
  bytes: Buffer;
  sha256: string;
  width: number;
  height: number;
  createdAt: string;
}

/** Small in-memory store (bounded, oldest evicted first). Real deployments use R2/S3. */
export class EvidenceStore {
  private readonly items = new Map<string, StoredEvidence>();
  constructor(private readonly capacity = 50) {}

  add(input: Omit<StoredEvidence, 'id' | 'sha256' | 'createdAt'>): StoredEvidence {
    const item: StoredEvidence = {
      ...input,
      id: randomUUID(),
      sha256: createHash('sha256').update(input.bytes).digest('hex'),
      createdAt: new Date().toISOString(),
    };
    this.items.set(item.id, item);
    while (this.items.size > this.capacity) {
      const oldest = this.items.keys().next().value;
      if (oldest === undefined) break;
      this.items.delete(oldest);
    }
    return item;
  }

  get(id: string): StoredEvidence | undefined {
    return this.items.get(id);
  }

  get size(): number {
    return this.items.size;
  }
}