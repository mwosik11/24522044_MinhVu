/**
 * Connects to the stdio server with the official MCP v2 client and prints what a host sees:
 * the tool list (schemas + annotations) and the result of a read-only scan.
 */
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const workspace = process.argv[2] ?? '.demo-workspace';
const transport = new StdioClientTransport({
  command: process.execPath,
  args: ['--import', 'tsx', 'src/server.ts'],
  env: { ...process.env, MCP_WORKSPACE_ROOT: workspace } as Record<string, string>,
  stderr: 'inherit',
});
const client = new Client({ name: 'inspect-tools', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
await client.connect(transport);

const { tools } = await client.listTools();
for (const tool of tools) {
  console.log(`\n■ ${tool.name}  ${JSON.stringify(tool.annotations)}`);
  console.log(`  ${tool.description}`);
}

const scan = await client.callTool({ name: 'scan_env_secrets', arguments: { dir: '.' } });
console.log('\n— scan_env_secrets —');
console.log(scan.content[0]?.type === 'text' ? scan.content[0].text.split('\n')[0] : scan);

await client.close();