import type { z } from 'zod';
import { clientEnv } from './env';

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type TokenProvider = () => Promise<string | null>;

interface RequestOptions<T> {
  method?: 'GET' | 'POST';
  body?: unknown;
  schema: z.ZodType<T>;
  getToken?: TokenProvider;
  signal?: AbortSignal;
}

async function errorMessageOf(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
      const issues = 'issues' in data && Array.isArray(data.issues) ? data.issues : [];
      const first = issues[0] as { message?: unknown } | undefined;
      return typeof first?.message === 'string' ? `${data.error}: ${first.message}` : data.error;
    }
  } catch {
    /* non-JSON error body */
  }
  return `HTTP ${res.status}`;
}

/**
 * fetch wrapper: always checks res.ok, attaches the Firebase ID token when asked,
 * and validates the JSON body with Zod before the UI ever sees it.
 */
export async function apiRequest<T>(path: string, options: RequestOptions<T>): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');

  if (options.getToken) {
    const token = await options.getToken();
    if (!token) throw new ApiError(401, 'Bạn cần đăng nhập để thực hiện thao tác này');
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${clientEnv.apiBaseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? null : JSON.stringify(options.body),
    signal: options.signal ?? null,
  });

  if (!res.ok) throw new ApiError(res.status, await errorMessageOf(res));

  const parsed = options.schema.safeParse(await res.json());
  if (!parsed.success) throw new ApiError(res.status, 'Phản hồi từ máy chủ không đúng định dạng');
  return parsed.data;
}