import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env.js';

const base = { MONGODB_URI: 'mongodb+srv://u:p@cluster.test/pulse', FIREBASE_PROJECT_ID: 'demo' };
const storage = { S3_ENDPOINT: 'https://acct.r2.cloudflarestorage.com', S3_BUCKET: 'b', S3_ACCESS_KEY_ID: 'k', S3_SECRET_ACCESS_KEY: 's', CDN_PUBLIC_BASE_URL: 'https://cdn.test/' };

describe('API configuration', () => {
  it('development works without storage, Pusher or Sentry', () => {
    expect(loadConfig({ ...base, PUSHER_APP_ID: '', ADMIN_UIDS: 'a, b' })).toMatchObject({ port: 4000, storage: undefined, pusher: undefined, sentryDsn: undefined });
    expect([...loadConfig({ ...base, ADMIN_UIDS: 'a, b' }).adminUids]).toEqual(['a', 'b']);
  });
  it('production requires direct media storage and an explicit CORS origin', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production' })).toThrow(/storage is required/);
    expect(() => loadConfig({ ...base, ...storage, NODE_ENV: 'production' })).toThrow(/CORS_ORIGINS/);
    expect(loadConfig({ ...base, ...storage, NODE_ENV: 'production', CORS_ORIGINS: 'https://pulse.vercel.app' }).storage?.cdnPublicBaseUrl).toBe('https://cdn.test');
  });
  it('rejects partial credentials and never echoes values', () => {
    expect(() => loadConfig({ ...base, S3_BUCKET: 'b' })).toThrow(/set together/);
    expect(() => loadConfig({ ...base, PUSHER_KEY: 'k' })).toThrow(/set together/);
    expect(() => loadConfig({ ...base, MONGODB_URI: 'http://user:hunter2@x' })).toThrow(expect.objectContaining({ message: expect.not.stringContaining('hunter2') }));
  });
});
