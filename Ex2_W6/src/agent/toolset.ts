import { createMCPClient, type MCPClient } from '@ai-sdk/mcp'
import { StdioMCPTransport } from '@ai-sdk/mcp/mcp-stdio'
import type { ToolSet } from 'ai'

/** Browser tools the agent may use: observe and navigate only — no clicks, typing or code execution. */
export const PLAYWRIGHT_ALLOWLIST = [
  'browser_navigate',
  'browser_snapshot',
  'browser_console_messages',
  'browser_network_requests',
  'browser_close',
] as const

/** DevTools tools for performance (LCP/INP/CLS) and network/console inspection. */
export const DEVTOOLS_ALLOWLIST = [
  'navigate_page',
  'performance_start_trace',
  'performance_stop_trace',
  'performance_analyze_insight',
  'list_console_messages',
  'list_network_requests',
] as const

export type ToolsetOptions = {
  /** Folder the audit server may read/patch. */
  workspaceRoot: string
  /** Enable Playwright MCP for live accessibility snapshots. */
  browser?: boolean
  /** Enable Chrome DevTools MCP for performance traces. */
  devtools?: boolean
}

export type Toolset = { tools: ToolSet; close: () => Promise<void> }

/** Keeps only allow-listed tools: anything else is never exposed to the LLM. */
export function pickTools(tools: ToolSet, allowlist: readonly string[]): ToolSet {
  return Object.fromEntries(Object.entries(tools).filter(([name]) => allowlist.includes(name)))
}

/** Minimal environment for child servers: never forward API keys they do not need. */
function childEnv(extra: Record<string, string> = {}): Record<string, string> {
  const env: Record<string, string> = { ...extra }
  for (const key of ['PATH', 'HOME', 'USERPROFILE', 'SystemRoot', 'TMPDIR']) {
    const value = process.env[key]
    if (value) env[key] = value
  }
  return env
}

export async function connectToolset(options: ToolsetOptions): Promise<Toolset> {
  const clients: MCPClient[] = []
  const tools: ToolSet = {}

  try {
    const audit = await createMCPClient({
      transport: new StdioMCPTransport({
        command: process.execPath,
        args: ['--import', 'tsx', 'src/stdio.ts'],
        env: childEnv({ MCP_WORKSPACE_ROOT: options.workspaceRoot }),
        stderr: 'inherit',
      }),
    })
    clients.push(audit)
    Object.assign(tools, await audit.tools())

    if (options.browser) {
      // Playwright MCP still uses the 2025 `initialize` handshake → disable v2 discovery
      const playwright = await createMCPClient({
        protocolVersionDiscovery: false,
        transport: new StdioMCPTransport({
          command: 'npx',
          args: ['-y', '@playwright/mcp@0.0.87', '--headless', '--isolated'],
          env: childEnv(),
          stderr: 'ignore',
        }),
      })
      clients.push(playwright)
      Object.assign(tools, pickTools(await playwright.tools(), PLAYWRIGHT_ALLOWLIST))
    }

    if (options.devtools) {
      const devtools = await createMCPClient({
        protocolVersionDiscovery: false,
        transport: new StdioMCPTransport({
          command: 'npx',
          args: ['-y', 'chrome-devtools-mcp@1.16.0', '--headless', '--isolated', '--no-usage-statistics'],
          env: childEnv(),
          stderr: 'ignore',
        }),
      })
      clients.push(devtools)
      Object.assign(tools, pickTools(await devtools.tools(), DEVTOOLS_ALLOWLIST))
    }
  } catch (error) {
    await Promise.allSettled(clients.map((client) => client.close()))
    throw error
  }

  return {
    tools,
    close: async () => {
      await Promise.allSettled(clients.map((client) => client.close()))
    },
  }
}