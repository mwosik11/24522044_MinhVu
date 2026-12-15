import { McpServer } from '@modelcontextprotocol/server';
import { registerScanEnvSecrets } from './tools/scanEnvSecrets.js';
import { registerAuditWcagRoute } from './tools/auditWcagRoute.js';
import { registerProposeA11yPatch } from './tools/proposeA11yPatch.js';
import type { ToolDeps } from './tools/deps.js';

export const SERVER_INFO = { name: 'hw2-mcp-dev-agent', version: '1.0.0' } as const;

/** Pure factory: a fresh McpServer with the three web-dev QA tools. No I/O happens here. */
export function createServer(deps: ToolDeps): McpServer {
  const server = new McpServer(SERVER_INFO, {
    capabilities: { tools: {} },
    instructions:
      'Web-dev QA toolkit. scan_env_secrets and audit_wcag_route are read-only. ' +
      'propose_a11y_patch writes files: always ask the human first.',
  });
  registerScanEnvSecrets(server, deps);
  registerAuditWcagRoute(server, deps);
  registerProposeA11yPatch(server, deps);
  return server;
}