import { ApiErrorSchema, type z } from '@s3t/contracts';
import { config } from './config';

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly issues: Array<{ path: string; message: string }> = []
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

interface RequestOptions { signal?: AbortSignal; token?: string | null }

/**
 * Every response is parsed with its Zod contract before it can reach React state:
 * an off-contract payload becomes an ApiRequestError, never a half-typed object.
 */
async function request<S extends z.ZodType>(method: 'GET' | 'POST', path: string, schema: S, body: unknown, options: RequestOptions): Promise<z.output<S>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers['Authorization'] = `Bearer ${options.token}`;
  const response = await fetch(`${config.apiBaseUrl}/api${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    ...(options.signal ? { signal: options.signal } : {})
  });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = ApiErrorSchema.safeParse(json);
    throw new ApiRequestError(error.success ? error.data.error : `Request failed (${response.status})`, response.status, error.success ? (error.data.issues ?? []) : []);
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiRequestError('The server answered with an unexpected shape', 502);
  return parsed.data;
}

export const api = {
  get: <S extends z.ZodType>(path: string, schema: S, options: RequestOptions = {}) => request('GET', path, schema, undefined, options),
  post: <S extends z.ZodType>(path: string, body: unknown, schema: S, options: RequestOptions = {}) => request('POST', path, schema, body ?? {}, options)
};
