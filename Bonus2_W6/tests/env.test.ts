import { describe, expect, it } from 'vitest';
import { loadConfig, loadDatabaseUrl } from '../src/config/env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@127.0.0.1:5432/db',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/db?replicaSet=rs0',
  FIREBASE_PROJECT_ID: 'demo-project',
  S3_ENDPOINT: 'https://acct.r2.cloudflarestorage.com',
  S3_BUCKET: 'b',
  S3_ACCESS_KEY_ID: 'k',
  S3_SECRET_ACCESS_KEY: 's',
  CDN_PUBLIC_BASE_URL: 'https://cdn.example.test/'
};

describe('loadConfig', () => {
  it('applies defaults and treats blank values as unset', () => {
    const config = loadConfig({ ...base, REDIS_URL: '', PUSHER_APP_ID: '', CORS_ORIGIN: 'http://a.test, http://b.test' });
    expect(config).toMatchObject({ host: '127.0.0.1', port: 4100, redisUrl: undefined, pusher: undefined, cdnPublicBaseUrl: 'https://cdn.example.test' });
    expect(config.corsOrigins).toEqual(['http://a.test', 'http://b.test']);
  });
  it('requires Redis and an https CDN in production', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production' })).toThrow(/REDIS_URL/);
    expect(() => loadConfig({ ...base, NODE_ENV: 'production', REDIS_URL: 'redis://r:6379', CDN_PUBLIC_BASE_URL: 'http://cdn.test' })).toThrow(/https/);
    expect(loadConfig({ ...base, NODE_ENV: 'production', REDIS_URL: 'rediss://r:6380' }).redisUrl).toBe('rediss://r:6380');
  });
  it('rejects partial Pusher credentials and wrong URL schemes', () => {
    expect(() => loadConfig({ ...base, PUSHER_APP_ID: '1' })).toThrow(/set together/);
    expect(() => loadConfig({ ...base, MONGODB_URI: 'http://x' })).toThrow(/MONGODB_URI/);
    expect(() => loadConfig({ ...base, DATABASE_URL: 'mysql://x' })).toThrow(/DATABASE_URL/);
  });
  it('does not echo secret values in errors', () => {
    expect(() => loadConfig({ ...base, S3_SECRET_ACCESS_KEY: '', DATABASE_URL: 'postgresql://user:hunter2@h/db', PORT: 'x' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('hunter2') })
    );
  });
  it('scripts only need DATABASE_URL', () => {
    expect(loadDatabaseUrl({ DATABASE_URL: base.DATABASE_URL })).toBe(base.DATABASE_URL);
    expect(() => loadDatabaseUrl({})).toThrow(/DATABASE_URL/);
  });
});
