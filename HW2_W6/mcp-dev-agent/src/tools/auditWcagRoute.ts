import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import { auditRoute } from '../a11y/auditRoute.js';
import { errorMessage, fail, ok } from '../lib/toolResult.js';
import type { ToolDeps } from './deps.js';

export const AUDIT_WCAG_ROUTE = 'audit_wcag_route';

const ImpactEnum = z.enum(['critical', 'serious', 'moderate', 'minor']);

export const AuditInput = z.object({
  url: z.url().describe('Page to audit, e.g. http://localhost:5173/ (host must be in AUDIT_ALLOWED_HOSTS)'),
});

export const AuditOutput = z.object({
  url: z.string(),
  title: z.string(),
  violationCount: z.number().int(),
  byImpact: z.object({ critical: z.number(), serious: z.number(), moderate: z.number(), minor: z.number() }),
  violations: z.array(
    z.object({ rule: z.string(), wcag: z.string(), impact: ImpactEnum, message: z.string(), target: z.string() }),
  ),
  ariaSnapshot: z.string().describe('Accessibility tree of <body> as exposed to assistive technology'),
});

export function registerAuditWcagRoute(server: McpServer, deps: ToolDeps): void {
  server.registerTool(
    AUDIT_WCAG_ROUTE,
    {
      title: 'Audit a route for WCAG 2.2 AA',
      description:
        'Read-only. Opens the URL in headless Chromium (Playwright), reads the accessibility tree via ' +
        'ariaSnapshot and checks: accessible names of buttons/links/images/form controls, heading order, ' +
        'h1 and <main> presence, html lang, document title, 24x24px target size (WCAG 2.5.8) and ' +
        'clickable non-interactive elements. Only localhost-style hosts are allowed.',
      inputSchema: AuditInput,
      outputSchema: AuditOutput,
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ url }) => {
      deps.logger.info(`${AUDIT_WCAG_ROUTE} url=${url}`);
      try {
        const audit = await auditRoute(url, {
          allowedHosts: deps.allowedHosts,
          executablePath: deps.chromiumExecutablePath,
          ...(deps.launchBrowser ? { launch: deps.launchBrowser } : {}),
        });
        const { critical, serious, moderate, minor } = audit.byImpact;
        const headline =
          audit.violationCount === 0
            ? `No WCAG violations detected on ${audit.url}.`
            : `${audit.violationCount} violation(s) on ${audit.url}: ${critical} critical, ${serious} serious, ${moderate} moderate, ${minor} minor.`;
        return ok(headline, audit);
      } catch (err) {
        deps.logger.warn(`${AUDIT_WCAG_ROUTE} failed`, errorMessage(err));
        const hint = /Executable doesn't exist|executable/i.test(errorMessage(err))
          ? ' (run `npm run browsers` or set CHROMIUM_EXECUTABLE_PATH)'
          : '';
        return fail(`audit_wcag_route failed: ${errorMessage(err)}${hint}`);
      }
    },
  );
}