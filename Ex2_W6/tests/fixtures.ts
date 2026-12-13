import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

/**
 * Planted values are assembled at runtime so this repository never contains
 * a string that a secret scanner (ours or GitHub's) would flag.
 */
export const PLANTED = {
  hardcodedSecret: ['const R2_SECRET', '_ACCESS_KEY = "demo-not-a-real-', 'secret-123"'].join(''),
  privateKey: ['-----BEGIN ', 'PRIVATE KEY-----'].join(''),
  herokuUrl: ['fetch("https://evidence-feed.', 'herokuapp.com/api/posts")'].join(''),
}

export const LEGACY_COMPONENT = `export function PostActions({ onLike }: { onLike: () => void }) {
  return (
    <footer>
      <div className="post__option" onClick={onLike}>
        Like
      </div>
      <button onClick={onLike}>
        <svg aria-hidden="true" />
      </button>
      <button type="button">Share</button>
    </footer>
  )
}
`

/** Creates a throw-away workspace: { 'relative/path': 'content' }. */
export async function createWorkspace(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'mcp-audit-'))
  for (const [relative, content] of Object.entries(files)) {
    const full = path.join(root, relative)
    await mkdir(path.dirname(full), { recursive: true })
    await writeFile(full, content, 'utf8')
  }
  return root
}