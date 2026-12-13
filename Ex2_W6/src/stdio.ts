import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { resolveWorkspaceRoot } from './config.js'
import { log } from './log.js'
import { createAuditServer } from './server/createServer.js'

const root = resolveWorkspaceRoot()

// stdout is reserved for JSON-RPC frames; log() writes to stderr only
const handle = serveStdio(() => createAuditServer({ root }), {
  onerror: (error) => log('stdio transport error', error),
})
log(`stdio server ready — workspace root: ${root}`)

process.on('SIGINT', () => {
  void handle.close().then(() => process.exit(0))
})