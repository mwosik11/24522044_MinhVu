/**
 * Creates demo-target/: a tiny React project with planted defects for the QA agent.
 * Planted strings are assembled at runtime so this repository never contains them.
 */
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

const TARGET = path.resolve('demo-target')

const files: Record<string, string> = {
  // .env is NOT listed → check_env_leaks must report it
  '.gitignore': 'node_modules/\ndist/\n',
  '.env': ['VITE_PUSHER_', 'KEY=demo-key\n'].join(''),
  'src/config.ts': [
    'export const API_URL = "https://evidence-feed.',
    'herokuapp.com"\n',
    'export const R2_SECRET',
    '_ACCESS_KEY = "demo-not-a-real-',
    'secret-123"\n',
  ].join(''),
  'src/components/PostActions.tsx': `export function PostActions({ onLike }: { onLike: () => void }) {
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
`,
  'src/components/StoryChip.tsx': `export function StoryChip({ name, open }: { name: string; open: () => void }) {
  return <span className="story" onClick={open}>{name}</span>
}
`,
}

await rm(TARGET, { recursive: true, force: true })
for (const [relative, content] of Object.entries(files)) {
  const full = path.join(TARGET, relative)
  await mkdir(path.dirname(full), { recursive: true })
  await writeFile(full, content, 'utf8')
}
console.log(`Seeded ${Object.keys(files).length} files in ${path.relative(process.cwd(), TARGET)}/`)