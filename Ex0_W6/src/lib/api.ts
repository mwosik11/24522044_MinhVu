import { env } from '../config/env'
import { PostListSchema, PostSchema, type Post } from '../schemas/post'

const POSTS_URL = `${env.VITE_API_BASE_URL}/api/v2/posts`

export async function fetchPosts(signal: AbortSignal): Promise<Post[]> {
  const res = await fetch(POSTS_URL, { signal })
  if (!res.ok) throw new Error(`Failed to load feed (HTTP ${res.status})`)
  return PostListSchema.parse(await res.json())
}

/**
 * Sends native FormData. NEVER set 'Content-Type' manually:
 * the browser generates the correct 'multipart/form-data; boundary=...' header.
 */
export async function createPost(form: FormData, idToken: string): Promise<Post> {
  const res = await fetch(POSTS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${idToken}` },
    body: form,
  })
  if (!res.ok) throw new Error(`Failed to create post (HTTP ${res.status})`)
  return PostSchema.parse(await res.json())
}