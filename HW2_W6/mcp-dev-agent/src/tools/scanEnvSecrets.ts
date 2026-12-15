import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { scanSecrets } from '../scanner/scanSecrets.js';
import { errorMessage, fail, ok } from '../lib/toolResult.js';
import type { ToolDeps } from './deps.js';

export const SCAN_ENV_SECRETS = 'scan_env_secrets';

const SeverityEnum = z.enum(['critical', 'high', 'medium', 'low']);

export const ScanInput = z.object({
  dir: z
    .string()
    .default('.')
    .describe('Directory to scan, relative to the workspace root (default ".")'),
});

export const ScanOutput = z.object({
  root: z.string(),
  scannedFiles: z.number().int(),
  truncated: z.boolean(),
  findings: z.array(
    z.object({
      rule: z.string(),
      severity: SeverityEnum,
      file: z.string(),
      line: z.number().int(),
      column: z.number().int(),
      message: z.string(),
      preview: z.string().describe('Masked excerpt; the full secret is never returned'),
    }),
  ),
  summary: z.object({ critical: z.number(), high: z.number(), medium: z.number(), low: z.number() }),
});

export function registerScanEnvSecrets(server: McpServer, deps: ToolDeps): void {
  server.registerTool(
    SCAN_ENV_SECRETS,
    {
      title: 'Scan for leaked secrets',
      description:
        'Read-only. Scans project files (AST + provider regexes) for hard-coded API keys, private keys, ' +
        'credential-bearing connection strings, public env vars holding secrets, and .env files that are ' +
        'committed or not git-ignored. Values are masked in the output.',
      inputSchema: ScanInput,
      outputSchema: ScanOutput,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ dir }) => {
      deps.logger.info(`${SCAN_ENV_SECRETS} dir=${dir}`);
      try {
        const report = await scanSecrets(deps.workspace, dir);
        const { critical, high, medium, low } = report.summary;
        const headline =
          report.findings.length === 0
            ? `Clean: no leaked credentials found in ${report.scannedFiles} file(s).`
            : `${report.findings.length} finding(s) in ${report.scannedFiles} file(s): ${critical} critical, ${high} high, ${medium} medium, ${low} low.`;
        return ok(headline, report);
      } catch (err) {
        deps.logger.warn(`${SCAN_ENV_SECRETS} failed`, errorMessage(err));
        return fail(`scan_env_secrets failed: ${errorMessage(err)}`);
      }
    },
  );
}