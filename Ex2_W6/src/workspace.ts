import { readdir, realpath } from 'node:fs/promises'
import path from 'node:path'

/** An expected, recoverable problem with a tool argument (reported as isError). */
export class WorkspaceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'WorkspaceError'
  }
}

/**
 * Resolves a user/LLM-supplied path inside the workspace root.
 * Rejects `../` escapes, absolute paths outside the root and symlinks pointing outside.
 */
export async function resolveInside(root: string, relativePath: string): Promise<string> {
  const rootReal = await realpath(root)
  let targetReal: string
  try {
    targetReal = await realpath(path.resolve(rootReal, relativePath))
  } catch {
    throw new WorkspaceError(`Path not found: ${relativePath}`)
  }

  const rel = path.relative(rootReal, targetReal)
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    throw new WorkspaceError(`Path escapes the workspace root: ${relativePath}`)
  }
  return targetReal
}

/** Path relative to the root, always with forward slashes (stable across OSes). */
export function toRelative(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join('/')
}

const SKIPPED_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage'])

/** Recursively lists files accepted by `accept`, skipping dependency/build folders. */
export async function listFiles(dir: string, accept: (fileName: string) => boolean, limit = 2000): Promise<string[]> {
  const files: string[] = []

  async function walk(current: string): Promise<void> {
    const entries = await readdir(current, { withFileTypes: true })
    for (const entry of entries) {
      if (files.length >= limit) return
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) {
        if (!SKIPPED_DIRS.has(entry.name)) await walk(full)
      } else if (entry.isFile() && accept(entry.name)) {
        files.push(full)
      }
    }
  }

  await walk(dir)
  return files.sort()
}