import { resolveWorkspaceRoot } from './config.js'
import { log } from './log.js'
import { startHttpServer } from './server/httpServer.js'

const root = resolveWorkspaceRoot()
const port = Number(process.env.MCP_HTTP_PORT ?? 3333)

const running = await startHttpServer({ root, port })
log(`Streamable HTTP server on ${running.url} — workspace root: ${root}`)

process.on('SIGINT', () => {
  void running.close().then(() => process.exit(0))
})