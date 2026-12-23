import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMCPClient, type MCPClient } from '@ai-sdk/mcp';
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Spawns the stdio MCP server (TypeScript via tsx) and adapts its tools for the AI SDK. */
export async function connectMcpTools(env: Record<string, string>): Promise<{ client: MCPClient; tools: Awaited<ReturnType<MCPClient['tools']>> }> {
  const entry = path.resolve(here, '..', 'server.ts');
  const client = await createMCPClient({
    name: 's3t-pulse-audit-agent',
    transport: new StdioMCPTransport({ command: process.execPath, args: ['--import', 'tsx', entry], env, stderr: 'inherit' })
  });
  return { client, tools: await client.tools() };
}
