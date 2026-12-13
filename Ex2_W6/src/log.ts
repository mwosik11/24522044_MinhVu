/**
 * stdio transport rule: stdout carries ONLY JSON-RPC frames.
 * Every diagnostic goes to stderr — a single console.log would corrupt the protocol stream.
 */
export function log(message: string, ...details: unknown[]): void {
  console.error(`[mcp-audit] ${message}`, ...details)
}