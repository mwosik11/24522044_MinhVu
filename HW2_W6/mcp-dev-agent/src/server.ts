#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { loadConfig } from './config.js';
import { createServer } from './createServer.js';
import { createLogger } from './lib/logger.js';
import { Workspace } from './lib/workspace.js';

/**
 * stdio entry point. stdout belongs to JSON-RPC; every log line goes to stderr.
 * serveStdio negotiates the protocol era (2026-07-28 stateless or legacy initialize).
 */
async function main(): Promise<void> {
  const logger = createLogger('mcp-dev-agent');
  const config = loadConfig();
  const workspace = await Workspace.open(config.MCP_WORKSPACE_ROOT);

  const deps = {
    workspace,
    logger,
    allowedHosts: config.AUDIT_ALLOWED_HOSTS,
    chromiumExecutablePath: config.CHROMIUM_EXECUTABLE_PATH,
  };

  const handle = serveStdio(() => createServer(deps), {
    onerror: (error) => logger.error('transport error', error.message),
  });
  logger.info(`ready on stdio — workspace ${workspace.root}, audit hosts ${config.AUDIT_ALLOWED_HOSTS.join(', ')}`);

  const shutdown = () => {
    void handle.close().finally(() => process.exit(0));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err: unknown) => {
  process.stderr.write(`[mcp-dev-agent] fatal: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});