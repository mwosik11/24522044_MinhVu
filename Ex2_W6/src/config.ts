import path from 'node:path'

/** The only folder the MCP server may read or patch. */
export function resolveWorkspaceRoot(env: NodeJS.ProcessEnv = process.env): string {
  return path.resolve(env.MCP_WORKSPACE_ROOT ?? 'demo-target')
}