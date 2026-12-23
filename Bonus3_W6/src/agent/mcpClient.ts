import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { MCP_PROTOCOL_VERSION } from '../config/env.js';

export interface ReviewMcpClient {
  callTool<T = unknown>(name: string, args: Record<string, unknown>): Promise<T>;
  listToolNames(): Promise<string[]>;
  close(): Promise<void>;
}

export interface McpClientOptions {
  baseUrl: string;
  accessToken: string;
  /** Sent as the Origin header; must be on the server's allow-list (Guardrail 02). */
  origin: string;
}

/**
 * Official MCP v2 client over the Streamable HTTP transport, PINNED to 2026-07-28: no
 * `initialize` handshake and no fallback to a 2025 revision. The SDK attaches the per-request
 * `_meta` envelope and the MCP-Protocol-Version / Mcp-Method / Mcp-Name headers itself.
 */
export async function connectReviewMcp(options: McpClientOptions): Promise<ReviewMcpClient> {
  const client = new Client(
    { name: 'uit-s3t-gemini-pr-reviewer', version: '1.1.0' },
    { versionNegotiation: { mode: { pin: MCP_PROTOCOL_VERSION } } },
  );
  const transport = new StreamableHTTPClientTransport(new URL(options.baseUrl), {
    requestInit: { headers: { Authorization: `Bearer ${options.accessToken}`, Origin: options.origin } },
  });
  await client.connect(transport);

  return {
    async callTool<T>(name: string, args: Record<string, unknown>): Promise<T> {
      const result = await client.callTool({ name, arguments: args });
      if (result.isError) {
        const text = Array.isArray(result.content)
          ? result.content.map((part) => ('text' in part ? String(part.text) : '')).join(' ')
          : '';
        throw new Error(text || `MCP tool ${name} failed`);
      }
      if (result.structuredContent !== undefined) return result.structuredContent as T;
      const first = Array.isArray(result.content) ? result.content.find((part) => part.type === 'text') : undefined;
      if (!first || !('text' in first)) throw new Error(`MCP tool ${name} returned no content`);
      return JSON.parse(String(first.text)) as T;
    },
    async listToolNames() {
      const { tools } = await client.listTools();
      return tools.map((tool) => tool.name);
    },
    close: () => client.close(),
  };
}
