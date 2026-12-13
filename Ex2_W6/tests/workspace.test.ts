import { mkdir, symlink } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { listFiles, resolveInside } from '../src/workspace.js'
import { createWorkspace } from './fixtures.js'

describe('resolveInside', () => {
  it('resolves a folder inside the workspace', async () => {
    const root = await createWorkspace({ 'src/a.ts': '' })
    await expect(resolveInside(root, 'src')).resolves.toMatch(/src$/)
  })

  it('rejects ../ path traversal', async () => {
    const root = await createWorkspace({ 'src/a.ts': '' })
    await expect(resolveInside(root, '../')).rejects.toThrow('escapes the workspace root')
  })

  it('rejects an absolute path outside the root', async () => {
    const root = await createWorkspace({ 'src/a.ts': '' })
    await expect(resolveInside(root, '/etc')).rejects.toThrow('escapes the workspace root')
  })

  it('rejects a symlink that points outside the root', async () => {
    const root = await createWorkspace({ 'src/a.ts': '' })
    const outside = await createWorkspace({ 'secret.txt': 'x' })
    await symlink(outside, path.join(root, 'link'))
    await expect(resolveInside(root, 'link')).rejects.toThrow('escapes the workspace root')
  })

  it('reports a missing path as a recoverable error', async () => {
    const root = await createWorkspace({})
    await expect(resolveInside(root, 'nope')).rejects.toThrow('Path not found: nope')
  })
})

describe('listFiles', () => {
  it('skips node_modules, .git and dist', async () => {
    const root = await createWorkspace({
      'src/App.tsx': '',
      'node_modules/pkg/index.tsx': '',
      'dist/App.tsx': '',
    })
    await mkdir(path.join(root, '.git'))
    const files = await listFiles(root, (name) => name.endsWith('.tsx'))
    expect(files.map((f) => path.relative(root, f))).toEqual([path.join('src', 'App.tsx')])
  })
})