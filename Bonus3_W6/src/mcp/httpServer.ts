import express, { type Request, type Response } from 'express';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { MCP_PROTOCOL_VERSION } from '../config/env.js';
import type { GitHubReader } from '../github/githubClient.js';
import { hasValidBearerToken } from '../security/bearerAuth.js';
import { isAllowedHost } from '../security/hostPolicy.js';
import { validateOrigin } from '../security/originPolicy.js';
import { registerReviewTools } from './tools.js';

export interface HttpAppOptions {
  allowedOrigins: readonly string[];
  allowedHosts: readonly string[];
  accessToken: string;
  github: GitHubReader;
  previewAuditPath: string;
  workspaceRoot?: string;
}

function jsonRpcError(res: Response, status: number, code: number, message: string, id: unknown) {
  res.status(status).json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
}

/**
 * Stateless MCP 2026-07-28 endpoint.
 *
 * Guard order (each answers before any MCP code runs):
 *   Host allow-list → Origin allow-list (403, also when Origin is missing) → Bearer token (401)
 * then the SDK's modern-only handler (`legacy: 'reject'`) validates the protocol itself:
 *   MCP-Protocol-Version header ↔ params._meta protocol version, Mcp-Method ↔ body.method,
 *   Mcp-Name ↔ params.name (mismatch → 400 / -32020), unsupported or 2025-era revisions and the
 *   old `initialize` handshake → -32022. A fresh McpServer is built for every request; there are
 *   no sessions to hijack.
 */
export function createHttpApp(options: HttpAppOptions) {
  const mcp = createMcpHandler(() => {
    const server = new McpServer({ name: 'uit-s3t-remote-pr-reviewer', version: '1.1.0' });
    registerReviewTools(server, {
      github: options.github,
      previewAuditPath: options.previewAuditPath,
      ...(options.workspaceRoot ? { workspaceRoot: options.workspaceRoot } : {}),
    });
    return server;
  }, {
    legacy: 'reject',
    // 'auto': plain JSON unless a tool emits progress first (then SSE). Our read-only tools never stream.
    responseMode: 'auto',
    logger: { debug: () => undefined, warn: (...args: unknown[]) => console.error('[mcp]', ...args) },
    onerror: (error) => console.error('[mcp]', error.message),
  });
  const handleMcp = toNodeHandler(mcp, { onerror: (error) => console.error('[mcp] adapter', error.message) });

  const app = express();
  app.disable('x-powered-by');
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok', protocol: MCP_PROTOCOL_VERSION });
  });

  app.use('/mcp', (req: Request, res: Response, next) => {
    if (!isAllowedHost(req.header('host'), options.allowedHosts)) {
      jsonRpcError(res, 403, -32003, 'Host header is not allowed', null);
      return;
    }
    const origin = validateOrigin(req.header('origin'), options.allowedOrigins);
    if (!origin.allowed) {
      jsonRpcError(res, 403, -32003, `Forbidden: ${origin.reason}`, null);
      return;
    }
    if (!hasValidBearerToken(req.header('authorization'), options.accessToken)) {
      res.setHeader('WWW-Authenticate', 'Bearer realm="mcp"');
      jsonRpcError(res, 401, -32001, 'Unauthorized MCP client', null);
      return;
    }
    next();
  });

  app.post('/mcp', express.json({ limit: '1mb', type: 'application/json' }), (req, res) => {
    void handleMcp(req, res, req.body);
  });
  app.all('/mcp', (_req, res) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'This stateless MCP endpoint accepts POST only' });
  });
  return app;
}
