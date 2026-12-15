import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createMCPClient, type MCPClient } from '@ai-sdk/mcp';
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Command that starts our MCP server: compiled JS when built, TypeScript via tsx in development. */
export function serverCommand(): { command: string; args: string[] } {
  const isCompiled = import.meta.url.endsWith('.js');
  const entry = path.resolve(here, '..', isCompiled ? 'server.js' : 'server.ts');
  return { command: process.execPath, args: isCompiled ? [entry] : ['--import', 'tsx', entry] };
}

export interface ConnectedTools {
  client: MCPClient;
  tools: Awaited<ReturnType<MCPClient['tools']>>;
}

/** Spawns the stdio MCP server as a child process and adapts its tools for the AI SDK. */
export async function connectMcpTools(env: Record<string, string>): Promise<ConnectedTools> {
  const { command, args } = serverCommand();
  const client = await createMCPClient({
    name: 'hw2-qa-agent',
    transport: new StdioMCPTransport({ command, args, env, stderr: 'inherit' }),
  });
  const tools = await client.tools();
  return { client, tools };
}