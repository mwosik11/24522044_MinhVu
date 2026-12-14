import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const base = {
  CLIENT_ORIGIN: 'http://localhost:5173, https://hw1.example',
  MONGODB_URI: 'mongodb://localhost/test',
  FIREBASE_PROJECT_ID: 'demo',
};

describe('loadEnv', () => {
  it('parses an R2 configuration and normalises values', () => {
    const env = loadEnv({
      ...base,
      STORAGE_PROVIDER: 'r2',
      R2_ACCESS_KEY_ID: 'k',
      R2_SECRET_ACCESS_KEY: 's',
      R2_BUCKET: 'b',
      R2_ENDPOINT: '',
      CDN_BASE_URL: 'https://cdn.example/',
    });
    expect(env.CLIENT_ORIGIN).toEqual(['http://localhost:5173', 'https://hw1.example']);
    expect(env.PORT).toBe(4000);
    expect(env.STORAGE_PROVIDER === 'r2' && env.CDN_BASE_URL).toBe('https://cdn.example');
    expect(env.STORAGE_PROVIDER === 'r2' && env.R2_ENDPOINT).toBeUndefined();
  });

  it('parses a Cloudinary configuration', () => {
    const env = loadEnv({
      ...base,
      STORAGE_PROVIDER: 'cloudinary',
      CLOUDINARY_CLOUD_NAME: 'c',
      CLOUDINARY_API_KEY: 'k',
      CLOUDINARY_API_SECRET: 's',
    });
    expect(env.STORAGE_PROVIDER).toBe('cloudinary');
  });

  it('fails fast listing every missing variable', () => {
    expect(() => loadEnv({ STORAGE_PROVIDER: 'r2' })).toThrow(/MONGODB_URI[\s\S]*R2_BUCKET/);
  });

  it('rejects an unknown storage provider', () => {
    expect(() => loadEnv({ ...base, STORAGE_PROVIDER: 'gridfs' })).toThrow(/STORAGE_PROVIDER/);
  });
});