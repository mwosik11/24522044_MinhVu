import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import ignore from 'ignore'
import { listFiles, resolveInside, toRelative } from '../workspace.js'

type SecretRule = { id: string; pattern: RegExp }

export const SECRET_RULES: readonly SecretRule[] = [
  { id: 'private-key', pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { id: 'aws-access-key-id', pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { id: 'google-api-key', pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { id: 'stripe-live-key', pattern: /\bsk_live_[0-9a-zA-Z]{16,}\b/ },
  { id: 'github-token', pattern: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  {
    id: 'hardcoded-secret',
    pattern: /\b[A-Z0-9_]*(?:SECRET|PASSWORD|PRIVATE_KEY|API_KEY|TOKEN)[A-Z0-9_]*\s*[:=]\s*['"`][^'"`\s]{8,}['"`]/,
  },
  { id: 'dead-heroku-url', pattern: /\bhttps?:\/\/[a-z0-9-]+\.herokuapp\.com\b/i },
]

export type SecretHit = { line: number; rule: string; preview: string }

export type SecretFinding = SecretHit & { file: string }

export type SecretReport = {
  scannedFiles: number
  findings: SecretFinding[]
  unignoredEnvFiles: string[]
}

/** Never send a secret back to the LLM: keep 4 characters, mask the rest. */
export function maskSecret(value: string): string {
  return value.length <= 4 ? '****' : `${value.slice(0, 4)}${'*'.repeat(Math.min(value.length - 4, 12))}`
}

/** Pure line-by-line scan of one file's content. */
export function scanContent(content: string): SecretHit[] {
  const hits: SecretHit[] = []
  content.split(/\r?\n/).forEach((text, index) => {
    for (const rule of SECRET_RULES) {
      const match = rule.pattern.exec(text)
      if (match) hits.push({ line: index + 1, rule: rule.id, preview: maskSecret(match[0]) })
    }
  })
  return hits
}

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|json|ya?ml)$|\.env\.example$/
const LOCK_FILE = /(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/
const ENV_FILE = /^\.env(?:\..+)?$/

function isEnvFile(name: string): boolean {
  return ENV_FILE.test(name) && name !== '.env.example'
}

/** Checks every .gitignore from the workspace root down to the file's folder. */
async function isGitIgnored(root: string, file: string): Promise<boolean> {
  const folders: string[] = []
  for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
    folders.unshift(dir)
    if (dir === root || dir === path.dirname(dir)) break
  }

  for (const dir of folders) {
    const gitignorePath = path.join(dir, '.gitignore')
    const exists = await stat(gitignorePath).then((s) => s.isFile(), () => false)
    if (!exists) continue
    const rules = ignore().add(await readFile(gitignorePath, 'utf8'))
    if (rules.ignores(path.relative(dir, file).split(path.sep).join('/'))) return true
  }
  return false
}

/**
 * Scans `dir` (relative to `root`) for hardcoded secrets and .env files that git would commit.
 * .env files are expected to hold secrets, so only their ignore status is checked.
 */
export async function scanSecrets(root: string, dir: string): Promise<SecretReport> {
  const rootReal = await realpath(root)
  const target = await resolveInside(rootReal, dir)

  const sourceFiles = await listFiles(target, (name) => SOURCE_FILE.test(name) && !LOCK_FILE.test(name))
  const findings: SecretFinding[] = []
  for (const file of sourceFiles) {
    for (const hit of scanContent(await readFile(file, 'utf8'))) {
      findings.push({ file: toRelative(rootReal, file), ...hit })
    }
  }

  const unignoredEnvFiles: string[] = []
  for (const envFile of await listFiles(target, isEnvFile)) {
    if (!(await isGitIgnored(rootReal, envFile))) unignoredEnvFiles.push(toRelative(rootReal, envFile))
  }

  return { scannedFiles: sourceFiles.length, findings, unignoredEnvFiles }
}