import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { Client, InMemoryTransport } from '@modelcontextprotocol/client'
import { afterEach, describe, expect, it } from 'vitest'
import { createAuditServer } from '../src/server/createServer.js'
import { createWorkspace, LEGACY_COMPONENT, PLANTED } from './fixtures.js'

let client: Client

async function connect(root: string): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  await createAuditServer({ root }).connect(serverTransport)
  client = new Client({ name: 'test-client', version: '1.0.0' })
  await client.connect(clientTransport)
  return client
}

afterEach(async () => {
  await client?.close()
})

describe('mcp-audit-server', () => {
  it('registers three tools with read-only / destructive annotations', async () => {
    const { tools } = await (await connect(await createWorkspace({}))).listTools()
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]))

    expect(Object.keys(byName).sort()).toEqual(['apply_a11y_patch', 'audit_wcag_buttons', 'check_env_leaks'])
    expect(byName.check_env_leaks?.annotations?.readOnlyHint).toBe(true)
    expect(byName.audit_wcag_buttons?.annotations?.readOnlyHint).toBe(true)
    expect(byName.apply_a11y_patch?.annotations?.destructiveHint).toBe(true)
    expect(byName.check_env_leaks?.outputSchema).toBeDefined()
  })

  it('check_env_leaks returns structuredContent with masked findings', async () => {
    const root = await createWorkspace({ 'src/config.ts': PLANTED.hardcodedSecret })
    const result = await (await connect(root)).callTool({ name: 'check_env_leaks', arguments: { dir: '.' } })

    expect(result.isError).toBeFalsy()
    expect(result.structuredContent).toMatchObject({
      scannedFiles: 1,
      findings: [{ file: 'src/config.ts', line: 1, rule: 'hardcoded-secret' }],
    })
    expect(JSON.stringify(result)).not.toContain('demo-not-a-real')
  })

  it('audit_wcag_buttons detects the planted clickable div', async () => {
    const root = await createWorkspace({ 'src/PostActions.tsx': LEGACY_COMPONENT })
    const result = await (await connect(root)).callTool({ name: 'audit_wcag_buttons', arguments: { dir: 'src' } })
    const report = result.structuredContent as { findings: Array<{ rule: string; line: number }> }

    expect(report.findings).toContainEqual(expect.objectContaining({ rule: 'clickable-non-interactive', line: 4 }))
  })

  it('repeats the findings as JSON in the text block (hosts may forward only `content`)', async () => {
    const root = await createWorkspace({ 'src/PostActions.tsx': LEGACY_COMPONENT })
    const result = await (await connect(root)).callTool({ name: 'audit_wcag_buttons', arguments: { dir: 'src' } })
    const [block] = result.content as Array<{ type: string; text: string }>

    expect(block?.text).toContain('"file": "src/PostActions.tsx"')
    expect(block?.text).toContain('"line": 4')
  })

  it('returns isError (not a crash) for path traversal, so the LLM can self-correct', async () => {
    const result = await (await connect(await createWorkspace({}))).callTool({
      name: 'check_env_leaks',
      arguments: { dir: '../../' },
    })
    expect(result.isError).toBe(true)
    expect(result.content).toEqual([{ type: 'text', text: 'Path escapes the workspace root: ../../' }])
  })

  it('rejects invalid input against the Zod schema before the handler runs', async () => {
    const result = await (await connect(await createWorkspace({}))).callTool({
      name: 'apply_a11y_patch',
      arguments: { file: 'a.tsx', line: -3 },
    })
    expect(result.isError).toBe(true)
  })

  it('apply_a11y_patch rewrites the file inside the workspace', async () => {
    const root = await createWorkspace({ 'src/PostActions.tsx': LEGACY_COMPONENT })
    const result = await (await connect(root)).callTool({
      name: 'apply_a11y_patch',
      arguments: { file: 'src/PostActions.tsx', line: 4 },
    })

    expect(result.isError).toBeFalsy()
    expect(await readFile(path.join(root, 'src/PostActions.tsx'), 'utf8')).toContain(
      '<button type="button" className="post__option"',
    )
  })
})