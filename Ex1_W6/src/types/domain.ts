/** Identity extracted from a verified Firebase ID token. */
export type AuthUser = {
  uid: string
  name: string
}

/** Verifies a raw ID token; rejects when the token is invalid or expired. */
export type TokenVerifier = (idToken: string) => Promise<AuthUser>

/** Shape returned to clients — matches the frontend PostSchema (Exercise 0). */
export type PostDTO = {
  _id: string
  authorUid: string
  username: string
  caption: string
  mediaUrl: string
  createdAt: string
}

export type NewPost = Omit<PostDTO, '_id' | 'createdAt'>

export interface PostRepository {
  listLatest(limit: number): Promise<PostDTO[]>
  create(input: NewPost): Promise<PostDTO>
}

export type SignedUpload = {
  key: string
  uploadUrl: string
  publicUrl: string
  expiresIn: number
  /** Headers the client MUST send with the PUT, otherwise the signature fails. */
  requiredHeaders: Record<string, string>
}

export interface MediaStorage {
  signUpload(input: { key: string; contentType: string; contentLength: number }): Promise<SignedUpload>
  putObject(input: { key: string; body: Uint8Array; contentType: string }): Promise<string>
  /** Returns the object key when the URL belongs to our CDN, otherwise null. */
  keyFromPublicUrl(url: string): string | null
  exists(key: string): Promise<boolean>
}