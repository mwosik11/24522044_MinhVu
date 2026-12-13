import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { MockLanguageModelV4 } from 'ai/test'
import { afterEach, describe, expect, it } from 'vitest'
import { runWithApproval } from '../src/agent/approvalLoop.js'
import { createQaAgent } from '../src/agent/qaAgent.js'
import { connectToolset, pickTools, type Toolset } from '../src/agent/toolset.js'
import { createWorkspace, LEGACY_COMPONENT } from './fixtures.js'

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
}
const callTool = (id: string, toolName: string, input: object) => ({
  content: [{ type: 'tool-call' as const, toolCallId: id, toolName, input: JSON.stringify(input) }],
  finishReason: { unified: 'tool-calls' as const, raw: 'tool_calls' },
  usage,
  warnings: [],
})
const answer = (text: string) => ({
  content: [{ type: 'text' as const, text }],
  finishReason: { unified: 'stop' as const, raw: 'stop' },
  usage,
  warnings: [],
})

/** Scripted "LLM": audit → patch line 4 → final report. */
const scriptedModel = () =>
  new MockLanguageModelV4({
    doGenerate: [
      callTool('c1', 'audit_wcag_buttons', { dir: 'src' }),
      callTool('c2', 'apply_a11y_patch', { file: 'src/PostActions.tsx', line: 4 }),
      answer('Report: 1 clickable div found.'),
    ],
  })

let toolset: Toolset | undefined
afterEach(async () => {
  await toolset?.close()
  toolset = undefined
})

describe('QA agent ↔ real MCP server over stdio', () => {
  it('exposes exactly the three audit tools', async () => {
    toolset = await connectToolset({ workspaceRoot: await createWorkspace({}) })
    expect(Object.keys(toolset.tools).sort()).toEqual(['apply_a11y_patch', 'audit_wcag_buttons', 'check_env_leaks'])
  })

  it('leaves the file untouched when the developer rejects the patch', async () => {
    const root = await createWorkspace({ 'src/PostActions.tsx': LEGACY_COMPONENT })
    toolset = await connectToolset({ workspaceRoot: root })

    const run = await runWithApproval(createQaAgent({ model: scriptedModel(), tools: toolset.tools }), 'Audit', async () => false)

    expect(run.approvals).toEqual([
      { toolName: 'apply_a11y_patch', input: { file: 'src/PostActions.tsx', line: 4 }, approved: false },
    ])
    expect(await readFile(path.join(root, 'src/PostActions.tsx'), 'utf8')).toBe(LEGACY_COMPONENT)
  })

  it('patches the file on disk only after approval', async () => {
    const root = await createWorkspace({ 'src/PostActions.tsx': LEGACY_COMPONENT })
    toolset = await connectToolset({ workspaceRoot: root })

    const run = await runWithApproval(createQaAgent({ model: scriptedModel(), tools: toolset.tools }), 'Audit', async () => true)

    expect(run.text).toBe('Report: 1 clickable div found.')
    expect(await readFile(path.join(root, 'src/PostActions.tsx'), 'utf8')).toContain(
      '<button type="button" className="post__option" onClick={onLike}>',
    )
  })
})

describe('what the model actually sees', () => {
  it('receives the real file and line of each finding, not just a summary', async () => {
    const root = await createWorkspace({ 'src/PostActions.tsx': LEGACY_COMPONENT })
    toolset = await connectToolset({ workspaceRoot: root })
    const model = new MockLanguageModelV4({
      doGenerate: [callTool('c1', 'audit_wcag_buttons', { dir: 'src' }), answer('done')],
    })

    await createQaAgent({ model, tools: toolset.tools }).generate({ prompt: 'Audit' })

    // Second model call = the prompt that contains the tool result
    const promptSeenByModel = JSON.stringify(model.doGenerateCalls[1]?.prompt)
    expect(promptSeenByModel).toContain('src/PostActions.tsx')
    expect(promptSeenByModel).toContain('clickable-non-interactive')
  })
})

describe('pickTools', () => {
  it('drops every browser tool that is not allow-listed', () => {
    const fake = { browser_snapshot: {}, browser_click: {}, browser_run_code_unsafe: {} }
    expect(Object.keys(pickTools(fake as never, ['browser_snapshot']))).toEqual(['browser_snapshot'])
  })
})