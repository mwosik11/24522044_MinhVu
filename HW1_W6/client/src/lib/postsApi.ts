import { apiRequest, type TokenProvider } from './apiClient';
import { PostListSchema, PostSchema, SignedUploadSchema, type Post, type SignedUpload } from '../types/post';
import type { AcceptedType } from './imageValidation';

export function fetchPosts(signal?: AbortSignal): Promise<Post[]> {
  return apiRequest('/api/v2/posts?limit=20', { schema: PostListSchema, ...(signal ? { signal } : {}) });
}

export function requestUploadSignature(
  file: { type: AcceptedType; size: number },
  getToken: TokenProvider,
  signal?: AbortSignal,
): Promise<SignedUpload> {
  return apiRequest('/api/v2/media/sign', {
    method: 'POST',
    body: { mimeType: file.type, size: file.size },
    schema: SignedUploadSchema,
    getToken,
    ...(signal ? { signal } : {}),
  });
}

export interface CreatePostBody {
  caption: string;
  mediaUrl: string;
  clientRequestId: string;
}

export function createPost(body: CreatePostBody, getToken: TokenProvider, signal?: AbortSignal): Promise<Post> {
  return apiRequest('/api/v2/posts', {
    method: 'POST',
    body,
    schema: PostSchema,
    getToken,
    ...(signal ? { signal } : {}),
  });
}