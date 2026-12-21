import { getAuthHeaders } from './auth';
import {
  CreatePostResponseSchema,
  PostsResponseSchema,
  type CreatePostInput,
  type PostRecord,
} from '../../../shared/postContract';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class NetworkError extends Error {
  readonly retryable = true;

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'NetworkError';
  }
}

async function readError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string') {
      return body.error;
    }
  } catch {
    // Keep the HTTP status as a useful fallback for non-JSON proxy responses.
  }
  return `Request failed with HTTP ${response.status}.`;
}

export async function fetchPosts(): Promise<PostRecord[]> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v2/posts`, { headers: { Accept: 'application/json' } });
  } catch (error) {
    throw new NetworkError('Could not reach the posts API.', { cause: error });
  }

  if (!response.ok) {
    throw new ApiError(await readError(response), response.status, response.status >= 500 || response.status === 429);
  }

  const parsed = PostsResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error('The server returned a response that does not match the Post contract.');
  return parsed.data;
}

export async function createPost(input: CreatePostInput, timeoutMs = 12_000): Promise<{ post: PostRecord; replayed: boolean }> {
  const headers = await getAuthHeaders();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(new DOMException('Request timed out.', 'TimeoutError')), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/v2/posts`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
  } catch (error) {
    throw new NetworkError(
      controller.signal.aborted ? 'The request timed out. It is safe to retry with the same request ID.' : 'Network unavailable. The post was kept for synchronization.',
      { cause: error },
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!response.ok) {
    // 401 is "try again after signing in", not a permanent rejection of the post itself.
    throw new ApiError(await readError(response), response.status, response.status >= 500 || [401, 408, 425, 429].includes(response.status));
  }

  const parsed = CreatePostResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error('The server returned an invalid create-post response.');
  return parsed.data;
}
