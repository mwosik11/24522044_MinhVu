import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyA11yPatch, convertClickableToButton } from '../src/scanner/patch.js'
import { auditJsx } from '../src/scanner/wcag.js'
import { createWorkspace, LEGACY_COMPONENT } from './fixtures.js'

describe('convertClickableToButton', () => {
  it('turns <div onClick> into <button type="button"> and keeps attributes and children', () => {
    const updated = convertClickableToButton('PostActions.tsx', LEGACY_COMPONENT, 4)
    expect(updated).toContain('<button type="button" className="post__option" onClick={onLike}>')
    expect(updated).toContain('Like\n      </button>')
    expect(auditJsx('PostActions.tsx', updated).map((i) => i.rule)).not.toContain('clickable-non-interactive')
  })

  it('handles self-closing elements', () => {
    expect(convertClickableToButton('a.tsx', 'const x = <span onClick={go} />', 1)).toBe(
      'const x = <button type="button" onClick={go} />',
    )
  })

  it('refuses a line without a clickable non-interactive element', () => {
    expect(() => convertClickableToButton('PostActions.tsx', LEGACY_COMPONENT, 1)).toThrow(
      'No clickable non-interactive element starts on line 1',
    )
  })
})

describe('applyA11yPatch', () => {
  it('writes the fix to disk and returns a before/after preview', async () => {
    const root = await createWorkspace({ 'src/PostActions.tsx': LEGACY_COMPONENT })
    const result = await applyA11yPatch(root, 'src/PostActions.tsx', 4)

    expect(result.before).toBe('<div className="post__option" onClick={onLike}>')
    expect(result.after).toBe('<button type="button" className="post__option" onClick={onLike}>')
    expect(await readFile(path.join(root, 'src/PostActions.tsx'), 'utf8')).toContain('</button>')
  })

  it('only patches .jsx/.tsx files inside the workspace', async () => {
    const root = await createWorkspace({ 'notes.md': '' })
    await expect(applyA11yPatch(root, 'notes.md', 1)).rejects.toThrow('Only .jsx/.tsx')
    await expect(applyA11yPatch(root, '../outside.tsx', 1)).rejects.toThrow()
  })
})