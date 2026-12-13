import { PassThrough } from 'node:stream'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { afterEach, describe, expect, it } from 'vitest'
import { startHttpServer, type RunningHttpServer } from '../src/server/httpServer.js'
import { createWorkspace, PLANTED } from './fixtures.js'

const cleanups: Array<() => Promise<void>> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

describe('stdio transport', () => {
  it('speaks pure JSON-RPC on stdout and logs only to stderr', async () => {
    const root = await createWorkspace({ 'src/config.ts': PLANTED.hardcodedSecret })
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', 'src/stdio.ts'],
      env: { PATH: process.env.PATH ?? '', MCP_WORKSPACE_ROOT: root },
      stderr: 'pipe',
    })
    const stderr: string[] = []
    ;(transport.stderr as PassThrough | null)?.on('data', (chunk: Buffer) => stderr.push(chunk.toString()))

    const client = new Client({ name: 'stdio-test', version: '1.0.0' })
    // If anything other than a JSON-RPC frame reached stdout, connect/callTool would fail to parse
    await client.connect(transport)
    cleanups.push(() => client.close())

    const result = await client.callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })
    expect(result.isError).toBeFalsy()
    expect(stderr.join('')).toContain('[mcp-audit] stdio server ready')
  })
})

describe('Streamable HTTP transport', () => {
  let running: RunningHttpServer

  async function start(): Promise<RunningHttpServer> {
    running = await startHttpServer({ root: await createWorkspace({}), port: 0 })
    cleanups.push(() => running.close())
    return running
  }

  it('binds to 127.0.0.1 and serves tools to a local client', async () => {
    const { url } = await start()
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/mcp$/)

    const client = new Client({ name: 'http-test', version: '1.0.0' })
    await client.connect(new StreamableHTTPClientTransport(new URL(url)))
    cleanups.push(() => client.close())
    const { tools } = await client.listTools()
    expect(tools).toHaveLength(3)
  })

  it('rejects a foreign Origin with 403 (DNS rebinding defense)', async () => {
    const { url } = await start()
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Origin: 'https://evil.example.com' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    })
    expect(res.status).toBe(403)
  })

  it('rejects a foreign Host header with 403', async () => {
    const { url } = await start()
    const { port } = new URL(url)
    const res = await new Promise<number>((resolve, reject) => {
      import('node:http').then(({ request }) => {
        const req = request(
          { host: '127.0.0.1', port, path: '/mcp', method: 'POST', headers: { Host: 'attacker.example.com', 'Content-Type': 'application/json' } },
          (response) => resolve(response.statusCode ?? 0),
        )
        req.on('error', reject)
        req.end('{}')
      }, reject)
    })
    expect(res).toBe(403)
  })

  it('returns 404 outside /mcp', async () => {
    const { url } = await start()
    const res = await fetch(url.replace('/mcp', '/admin'))
    expect(res.status).toBe(404)
  })
})