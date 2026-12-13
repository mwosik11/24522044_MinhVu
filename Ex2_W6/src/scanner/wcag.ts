import { readFile, realpath } from 'node:fs/promises'
import ts from 'typescript'
import { listFiles, resolveInside, toRelative } from '../workspace.js'
import { collectJsxTags, isClickableNonInteractive, parseJsx, type JsxTag } from './jsx.js'

export type A11yRule = 'clickable-non-interactive' | 'button-missing-type' | 'icon-button-missing-label'

export type A11yIssue = { line: number; column: number; rule: A11yRule; element: string; message: string }

export type A11yFinding = A11yIssue & { file: string }

export type A11yReport = { scannedFiles: number; findings: A11yFinding[] }

const LABEL_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'title']

/** True when a <button> has nothing a screen reader could announce. */
function hasNoAccessibleName(tag: JsxTag): boolean {
  if (LABEL_ATTRIBUTES.some((name) => tag.attributes.has(name))) return false
  if (!ts.isJsxElement(tag.element)) return true

  return !tag.element.children.some((child) => {
    if (ts.isJsxText(child)) return child.text.trim().length > 0
    // {label} or {t('share')} may render text — give it the benefit of the doubt
    return ts.isJsxExpression(child) && child.expression !== undefined
  })
}

/** Pure WCAG 2.2 audit of one JSX/TSX source file. */
export function auditJsx(fileName: string, source: string): A11yIssue[] {
  const issues: A11yIssue[] = []

  for (const tag of collectJsxTags(parseJsx(fileName, source))) {
    const at = { line: tag.line, column: tag.column, element: `<${tag.name}>` }

    if (isClickableNonInteractive(tag)) {
      issues.push({
        ...at,
        rule: 'clickable-non-interactive',
        message: `<${tag.name} onClick> is not focusable or keyboard-operable (WCAG 2.1.1). Use <button type="button">.`,
      })
    }

    if (tag.name === 'button') {
      if (!tag.attributes.has('type')) {
        issues.push({
          ...at,
          rule: 'button-missing-type',
          message: '<button> without type defaults to "submit" inside forms. Add type="button".',
        })
      }
      if (hasNoAccessibleName(tag)) {
        issues.push({
          ...at,
          rule: 'icon-button-missing-label',
          message: '<button> has no accessible name (WCAG 4.1.2). Add aria-label or visible text.',
        })
      }
    }
  }

  return issues
}

/** Audits every .jsx/.tsx file under `dir` (relative to `root`). */
export async function auditWcagButtons(root: string, dir: string): Promise<A11yReport> {
  const rootReal = await realpath(root)
  const target = await resolveInside(rootReal, dir)
  const files = await listFiles(target, (name) => /\.[jt]sx$/.test(name))

  const findings: A11yFinding[] = []
  for (const file of files) {
    for (const issue of auditJsx(file, await readFile(file, 'utf8'))) {
      findings.push({ file: toRelative(rootReal, file), ...issue })
    }
  }
  return { scannedFiles: files.length, findings }
}