import { tool } from 'ai'
import { MockLanguageModelV4 } from 'ai/test'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { runWithApproval } from '../src/agent/approvalLoop.js'
import { createQaAgent, MAX_AGENT_STEPS } from '../src/agent/qaAgent.js'

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
}

let callCounter = 0
const callTool = (toolName: string, input: object) => ({
  content: [{ type: 'tool-call' as const, toolCallId: `call-${++callCounter}`, toolName, input: JSON.stringify(input) }],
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

/** Local stand-ins for the MCP tools, with spies on execute(). */
function createTools() {
  const scan = vi.fn(async () => ({ findings: [] }))
  const patch = vi.fn(async () => ({ patched: true }))
  const tools = {
    check_env_leaks: tool({ inputSchema: z.object({ dir: z.string() }), execute: scan }),
    apply_a11y_patch: tool({ inputSchema: z.object({ file: z.string(), line: z.number() }), execute: patch }),
  }
  return { tools, scan, patch }
}

const PATCH_INPUT = { file: 'src/PostActions.tsx', line: 4 }

describe('QA ToolLoopAgent — human-in-the-loop', () => {
  it('pauses before apply_a11y_patch and never writes when the developer says no', async () => {
    const { tools, patch } = createTools()
    const model = new MockLanguageModelV4({
      doGenerate: [callTool('apply_a11y_patch', PATCH_INPUT), answer('Patch rejected, nothing changed.')],
    })
    const decide = vi.fn(async () => false)

    const run = await runWithApproval(createQaAgent({ model, tools }), 'Audit src', decide)

    expect(decide).toHaveBeenCalledWith({ toolName: 'apply_a11y_patch', input: PATCH_INPUT })
    expect(patch).not.toHaveBeenCalled()
    expect(run.approvals).toEqual([{ toolName: 'apply_a11y_patch', input: PATCH_INPUT, approved: false }])
    expect(run.text).toBe('Patch rejected, nothing changed.')
  })

  it('executes the patch exactly once after approval', async () => {
    const { tools, patch } = createTools()
    const model = new MockLanguageModelV4({
      doGenerate: [callTool('apply_a11y_patch', PATCH_INPUT), answer('Patched 1 element.')],
    })

    const run = await runWithApproval(createQaAgent({ model, tools }), 'Audit src', async () => true)

    expect(patch).toHaveBeenCalledTimes(1)
    expect(patch).toHaveBeenCalledWith(PATCH_INPUT, expect.anything())
    expect(run.text).toBe('Patched 1 element.')
  })

  it('runs read-only tools autonomously without asking', async () => {
    const { tools, scan } = createTools()
    const model = new MockLanguageModelV4({
      doGenerate: [callTool('check_env_leaks', { dir: '.' }), answer('No leaks.')],
    })
    const decide = vi.fn(async () => true)

    const run = await runWithApproval(createQaAgent({ model, tools }), 'Audit', decide)

    expect(scan).toHaveBeenCalledTimes(1)
    expect(decide).not.toHaveBeenCalled()
    expect(run.steps).toBe(2)
  })
})

describe('QA ToolLoopAgent — bounded loop', () => {
  it(`stops after ${MAX_AGENT_STEPS} steps even if the model never stops calling tools`, async () => {
    const { tools, scan } = createTools()
    const model = new MockLanguageModelV4({ doGenerate: async () => callTool('check_env_leaks', { dir: '.' }) })

    const result = await createQaAgent({ model, tools }).generate({ prompt: 'Loop forever' })

    expect(result.steps).toHaveLength(MAX_AGENT_STEPS)
    expect(model.doGenerateCalls).toHaveLength(MAX_AGENT_STEPS)
    expect(scan).toHaveBeenCalledTimes(MAX_AGENT_STEPS)
  })
})