import 'dotenv/config';
import { loadServerConfig } from './config/env.js';
import { GitHubClient } from './github/githubClient.js';
import { createHttpApp } from './mcp/httpServer.js';

const config = loadServerConfig();
const app = createHttpApp({
  allowedOrigins: config.ALLOWED_ORIGINS,
  allowedHosts: config.allowedHosts,
  accessToken: config.MCP_ACCESS_TOKEN,
  github: new GitHubClient(config.GITHUB_TOKEN, config.GITHUB_API_URL),
  previewAuditPath: config.PREVIEW_AUDIT_PATH,
});

app.listen(config.PORT, config.HOST, () => {
  // stderr only: stdout stays clean for tooling that captures it
  console.error(`[mcp] stateless MCP ${'2026-07-28'} endpoint on http://${config.HOST}:${config.PORT}/mcp`);
});
