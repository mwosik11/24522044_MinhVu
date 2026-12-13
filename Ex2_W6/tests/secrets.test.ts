import { describe, expect, it } from 'vitest'
import { maskSecret, scanContent, scanSecrets } from '../src/scanner/secrets.js'
import { createWorkspace, PLANTED } from './fixtures.js'

describe('scanContent', () => {
  it('detects a hardcoded secret assignment and masks it', () => {
    const [hit] = scanContent(PLANTED.hardcodedSecret)
    expect(hit?.rule).toBe('hardcoded-secret')
    expect(hit?.preview).not.toContain('demo-not-a-real')
  })

  it('detects PEM private keys and dead Heroku URLs with line numbers', () => {
    const hits = scanContent(['const ok = 1', PLANTED.privateKey, PLANTED.herokuUrl].join('\n'))
    expect(hits.map((h) => [h.line, h.rule])).toEqual([
      [2, 'private-key'],
      [3, 'dead-heroku-url'],
    ])
  })

  it('does not flag reading a secret from the environment', () => {
    expect(scanContent('const secret = process.env.R2_SECRET_ACCESS_KEY')).toEqual([])
  })
})

describe('maskSecret', () => {
  it('keeps only the first four characters', () => {
    expect(maskSecret('abcdefghijklmnop')).toBe('abcd************')
    expect(maskSecret('abc')).toBe('****')
  })
})

describe('scanSecrets', () => {
  it('reports source leaks and .env files that git would commit', async () => {
    const root = await createWorkspace({
      'src/config.ts': PLANTED.hardcodedSecret,
      '.env': 'TOKEN=x',
      'api/.env.local': 'TOKEN=x',
      'api/.gitignore': '.env.local\n',
      '.env.example': 'TOKEN=',
    })

    const report = await scanSecrets(root, '.')

    expect(report.findings).toEqual([
      expect.objectContaining({ file: 'src/config.ts', line: 1, rule: 'hardcoded-secret' }),
    ])
    expect(report.unignoredEnvFiles).toEqual(['.env'])
  })

  it('treats .env as safe once a parent .gitignore covers it', async () => {
    const root = await createWorkspace({ '.gitignore': '.env\n', 'web/.env': 'TOKEN=x' })
    const report = await scanSecrets(root, '.')
    expect(report.unignoredEnvFiles).toEqual([])
  })

  it('refuses to scan outside the workspace', async () => {
    const root = await createWorkspace({})
    await expect(scanSecrets(root, '../..')).rejects.toThrow('escapes the workspace root')
  })
})