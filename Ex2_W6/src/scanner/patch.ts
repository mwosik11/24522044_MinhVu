import { readFile, realpath, writeFile } from 'node:fs/promises'
import ts from 'typescript'
import { resolveInside, toRelative, WorkspaceError } from '../workspace.js'
import { collectJsxTags, isClickableNonInteractive, parseJsx } from './jsx.js'

export type PatchResult = {
  file: string
  line: number
  before: string
  after: string
}

type Edit = { start: number; end: number; text: string }

/**
 * Pure transform: turns the clickable non-interactive element on `line` into
 * `<button type="button">`, keeping every attribute and child untouched.
 */
export function convertClickableToButton(fileName: string, source: string, line: number): string {
  const sourceFile = parseJsx(fileName, source)
  const tag = collectJsxTags(sourceFile).find((t) => t.line === line && isClickableNonInteractive(t))
  if (!tag) throw new WorkspaceError(`No clickable non-interactive element starts on line ${line}`)

  const edits: Edit[] = []
  const typeAttribute = tag.attributes.has('type') ? '' : ' type="button"'
  edits.push({
    start: tag.opening.tagName.getStart(sourceFile),
    end: tag.opening.tagName.getEnd(),
    text: `button${typeAttribute}`,
  })
  if (ts.isJsxElement(tag.element)) {
    const closing = tag.element.closingElement.tagName
    edits.push({ start: closing.getStart(sourceFile), end: closing.getEnd(), text: 'button' })
  }

  // Apply from the end of the file backwards so earlier offsets stay valid
  return edits
    .sort((a, b) => b.start - a.start)
    .reduce((text, edit) => text.slice(0, edit.start) + edit.text + text.slice(edit.end), source)
}

/** MUTATING: rewrites a file on disk. Only callable after human approval in the agent. */
export async function applyA11yPatch(root: string, file: string, line: number): Promise<PatchResult> {
  if (!/\.[jt]sx$/.test(file)) throw new WorkspaceError('Only .jsx/.tsx files can be patched')

  const rootReal = await realpath(root)
  const target = await resolveInside(rootReal, file)
  const source = await readFile(target, 'utf8')
  const updated = convertClickableToButton(target, source, line)
  await writeFile(target, updated, 'utf8')

  const lineOf = (text: string) => text.split(/\r?\n/)[line - 1]?.trim() ?? ''
  return { file: toRelative(rootReal, target), line, before: lineOf(source), after: lineOf(updated) }
}