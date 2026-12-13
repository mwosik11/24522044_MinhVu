import { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'
import { log } from '../log.js'
import { applyA11yPatch } from '../scanner/patch.js'
import { scanSecrets } from '../scanner/secrets.js'
import { auditWcagButtons } from '../scanner/wcag.js'
import { WorkspaceError } from '../workspace.js'

export type AuditServerOptions = {
  /** Every path a tool receives is resolved inside this folder. */
  root: string
}

const DirInput = z.object({
  dir: z.string().min(1).describe('Folder to scan, relative to the workspace root (use "." for the root)'),
})

const SecretReportSchema = z.object({
  scannedFiles: z.number(),
  findings: z.array(z.object({ file: z.string(), line: z.number(), rule: z.string(), preview: z.string() })),
  unignoredEnvFiles: z.array(z.string()),
})

const A11yReportSchema = z.object({
  scannedFiles: z.number(),
  findings: z.array(
    z.object({
      file: z.string(),
      line: z.number(),
      column: z.number(),
      rule: z.string(),
      element: z.string(),
      message: z.string(),
    }),
  ),
})

const PatchInput = z.object({
  file: z.string().min(1).describe('A .tsx/.jsx file, relative to the workspace root'),
  line: z.number().int().positive().describe('Line where the clickable <div>/<span> starts'),
})

const PatchResultSchema = z.object({ file: z.string(), line: z.number(), before: z.string(), after: z.string() })

/**
 * Expected failures (bad path, nothing to patch) come back as isError results,
 * so the host LLM can read the message and self-correct instead of the process crashing.
 */
function toolError(error: unknown) {
  if (!(error instanceof WorkspaceError)) log('unexpected tool failure', error)
  const message = error instanceof WorkspaceError ? error.message : 'Internal tool error'
  return { isError: true, content: [{ type: 'text' as const, text: message }] }
}

/**
 * Returns the report twice: `structuredContent` for programmatic clients and the same JSON
 * inside the text block. Many hosts (e.g. @ai-sdk/mcp) forward ONLY `content` to the model,
 * so a summary-only text would hide every file/line and invite the LLM to guess.
 */
function jsonResult<T extends Record<string, unknown>>(summary: string, report: T) {
  return {
    content: [{ type: 'text' as const, text: `${summary}\n${JSON.stringify(report, null, 2)}` }],
    structuredContent: report,
  }
}

/** Factory: a fresh server per stdio connection or per stateless HTTP request. */
export function createAuditServer({ root }: AuditServerOptions): McpServer {
  const server = new McpServer({ name: 'mcp-audit-server', version: '2.0.0' })

  server.registerTool(
    'check_env_leaks',
    {
      title: 'Check environment leaks',
      description:
        'Scans a project folder for hardcoded secrets, private keys, dead *.herokuapp.com URLs ' +
        'and .env files that are not gitignored. Secret values are masked.',
      inputSchema: DirInput,
      outputSchema: SecretReportSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ dir }) => {
      log(`check_env_leaks dir=${dir}`)
      try {
        const report = await scanSecrets(root, dir)
        const summary = `${report.findings.length} leak(s), ${report.unignoredEnvFiles.length} unignored .env file(s) in ${report.scannedFiles} file(s)`
        return jsonResult(summary, report)
      } catch (error) {
        return toolError(error)
      }
    },
  )

  server.registerTool(
    'audit_wcag_buttons',
    {
      title: 'Audit WCAG buttons',
      description:
        'Parses .jsx/.tsx files and reports clickable <div>/<span> elements, <button> without type ' +
        'and icon buttons without an accessible name (WCAG 2.2 AA).',
      inputSchema: DirInput,
      outputSchema: A11yReportSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ dir }) => {
      log(`audit_wcag_buttons dir=${dir}`)
      try {
        const report = await auditWcagButtons(root, dir)
        const summary = `${report.findings.length} accessibility issue(s) in ${report.scannedFiles} component file(s)`
        return jsonResult(summary, report)
      } catch (error) {
        return toolError(error)
      }
    },
  )

  server.registerTool(
    'apply_a11y_patch',
    {
      title: 'Apply accessibility patch',
      description:
        'MUTATING: rewrites the clickable <div>/<span> that starts on the given line into ' +
        '<button type="button">. Requires human approval in the agent.',
      inputSchema: PatchInput,
      outputSchema: PatchResultSchema,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false },
    },
    async ({ file, line }) => {
      log(`apply_a11y_patch file=${file} line=${line}`)
      try {
        const result = await applyA11yPatch(root, file, line)
        return jsonResult(`Patched ${result.file}:${result.line}`, result)
      } catch (error) {
        return toolError(error)
      }
    },
  )

  return server
}