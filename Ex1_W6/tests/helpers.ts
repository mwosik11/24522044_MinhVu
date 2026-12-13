import type { AppDeps } from '../src/app.js'
import type { AuthUser, MediaStorage, PostDTO, PostRepository, TokenVerifier } from '../src/types/domain.js'

export const CDN = 'https://cdn.test'

export const USERS: Record<string, AuthUser> = {
  'token-himass': { uid: 'uid-himass', name: 'Himass' },
  'token-tanvuu': { uid: 'uid-tanvuu', name: 'TanVuu' },
}

/** Fake verifier: only the tokens listed in USERS are valid. */
export const fakeVerifier: TokenVerifier = async (token) => {
  const user = USERS[token]
  if (!user) throw new Error('invalid token')
  return user
}

/** In-memory storage that behaves like R2 for the API's purposes. */
export function createFakeStorage(): MediaStorage & { objects: Map<string, string> } {
  const objects = new Map<string, string>()
  return {
    objects,
    async signUpload({ key, contentType }) {
      return {
        key,
        uploadUrl: `https://upload.test/${key}?X-Amz-Signature=fake`,
        publicUrl: `${CDN}/${key}`,
        expiresIn: 300,
        requiredHeaders: { 'Content-Type': contentType },
      }
    },
    async putObject({ key, contentType }) {
      objects.set(key, contentType)
      return `${CDN}/${key}`
    },
    keyFromPublicUrl(url) {
      return url.startsWith(`${CDN}/`) ? url.slice(CDN.length + 1) : null
    },
    async exists(key) {
      return objects.has(key)
    },
  }
}

export function createFakePosts(): PostRepository & { rows: PostDTO[] } {
  const rows: PostDTO[] = []
  return {
    rows,
    async listLatest(limit) {
      return rows.slice(0, limit)
    },
    async create(input) {
      const post: PostDTO = { ...input, _id: `post-${rows.length + 1}`, createdAt: new Date().toISOString() }
      rows.unshift(post)
      return post
    },
  }
}

export function createTestDeps(): AppDeps & {
  storage: ReturnType<typeof createFakeStorage>
  posts: ReturnType<typeof createFakePosts>
} {
  return {
    corsOrigin: 'http://localhost:5173',
    verifyToken: fakeVerifier,
    storage: createFakeStorage(),
    posts: createFakePosts(),
  }
}