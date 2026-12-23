import { afterEach, describe, expect, it, vi } from 'vitest';
import { PostListSchema } from '@s3t/contracts';
import { api, ApiRequestError } from '../src/lib/api';
import { post } from './fixtures';

// A fresh Response per call: a body can only be read once.
const respond = (status: number, body: unknown) =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
afterEach(() => vi.restoreAllMocks());

describe('Zod-validated API client', () => {
  it('returns parsed data on a contract-valid response and sends the Bearer token', async () => {
    const fetchMock = respond(200, [post(1)]);
    await expect(api.get('/posts', PostListSchema)).resolves.toHaveLength(1);
    await api.post('/posts', { body: 'x' }, PostListSchema, { token: 'tok' });
    const init = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer tok');
  });
  it('rejects an off-contract success payload instead of passing it to React', async () => {
    respond(200, [{ id: 1, body: null }]);
    await expect(api.get('/posts', PostListSchema)).rejects.toMatchObject({ status: 502 });
  });
  it('surfaces API errors with their field issues', async () => {
    respond(400, { error: 'Invalid request body', issues: [{ path: 'body', message: 'Write something first' }] });
    const error = await api.get('/posts', PostListSchema).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({ status: 400, message: 'Invalid request body', issues: [{ path: 'body', message: 'Write something first' }] });
  });
});
