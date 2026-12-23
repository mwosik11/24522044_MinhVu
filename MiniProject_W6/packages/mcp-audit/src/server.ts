import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { auditConfig } from './config.js';
import { createServer } from './createServer.js';
import { Workspace } from './workspace.js';

/** stdio entry point: stdout carries JSON-RPC only; diagnostics go to stderr. */
async function main(): Promise<void> {
  const config = auditConfig();
  const workspace = await Workspace.open(config.root);
  const handle = serveStdio(() => createServer({ workspace, allowedHosts: config.allowedHosts, chromiumExecutablePath: config.chromiumExecutablePath }), {
    onerror: (error) => process.stderr.write(`[mcp-audit] transport error: ${error.message}\n`)
  });
  process.stderr.write(`[mcp-audit] ready on stdio — root ${workspace.root}, hosts ${config.allowedHosts.join(', ')}\n`);
  const shutdown = () => void handle.close().finally(() => process.exit(0));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  process.stderr.write(`[mcp-audit] fatal: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
