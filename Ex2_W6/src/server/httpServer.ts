import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { localhostHostValidation, localhostOriginValidation, toNodeHandler } from '@modelcontextprotocol/node'
import { createMcpHandler } from '@modelcontextprotocol/server'
import { createAuditServer } from './createServer.js'

export type RunningHttpServer = {
  url: string
  close: () => Promise<void>
}

/**
 * Stateless Streamable HTTP endpoint at POST /mcp.
 * Bound to 127.0.0.1 and guarded against DNS rebinding: a foreign Host or Origin gets 403.
 */
export async function startHttpServer(options: { root: string; port: number }): Promise<RunningHttpServer> {
  const handler = createMcpHandler(() => createAuditServer({ root: options.root }))
  const nodeHandler = toNodeHandler(handler)
  const validateHost = localhostHostValidation()
  const validateOrigin = localhostOriginValidation()

  const server: Server = createServer((req, res) => {
    if (new URL(req.url ?? '/', 'http://127.0.0.1').pathname !== '/mcp') {
      res.writeHead(404).end()
      return
    }
    if (!validateHost(req, res) || !validateOrigin(req, res)) return
    void nodeHandler(req, res)
  })

  await new Promise<void>((resolve) => server.listen(options.port, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo

  return {
    url: `http://127.0.0.1:${port}/mcp`,
    close: async () => {
      await handler.close()
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
    },
  }
}