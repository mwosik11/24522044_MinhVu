import { describe, expect, it } from 'vitest'
import { auditJsx, auditWcagButtons } from '../src/scanner/wcag.js'
import { createWorkspace, LEGACY_COMPONENT } from './fixtures.js'

describe('auditJsx', () => {
  it('flags the three legacy button problems with exact positions', () => {
    const issues = auditJsx('PostActions.tsx', LEGACY_COMPONENT)
    expect(issues.map((i) => [i.line, i.rule])).toEqual([
      [4, 'clickable-non-interactive'],
      [7, 'button-missing-type'],
      [7, 'icon-button-missing-label'],
    ])
  })

  it('accepts accessible buttons', () => {
    const source = `const a = <button type="button" aria-label="Close"><svg /></button>
const b = <button type="submit">Save</button>
const c = <button type="button">{label}</button>`
    expect(auditJsx('ok.tsx', source)).toEqual([])
  })

  it('ignores custom components and native interactive elements', () => {
    const source = `const a = <Card onClick={open} />
const b = <a href="/x" onClick={track}>Docs</a>`
    expect(auditJsx('ok.tsx', source)).toEqual([])
  })
})

describe('auditWcagButtons', () => {
  it('scans only .jsx/.tsx files and reports paths relative to the root', async () => {
    const root = await createWorkspace({
      'src/PostActions.tsx': LEGACY_COMPONENT,
      'src/util.ts': 'export const x = 1',
    })
    const report = await auditWcagButtons(root, 'src')
    expect(report.scannedFiles).toBe(1)
    expect(new Set(report.findings.map((f) => f.file))).toEqual(new Set(['src/PostActions.tsx']))
  })
})