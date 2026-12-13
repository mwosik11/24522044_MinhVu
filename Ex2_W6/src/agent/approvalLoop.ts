import type { Agent, ModelMessage, ToolApprovalResponse } from 'ai'

export type ApprovalRequest = { toolName: string; input: unknown }

/** Asks the developer; resolve true to allow the tool call. */
export type ApprovalDecider = (request: ApprovalRequest) => Promise<boolean>

export type AgentRun = { text: string; steps: number; approvals: Array<ApprovalRequest & { approved: boolean }> }

/** Each round is one bounded generate() call; total work is at most MAX_ROUNDS × MAX_AGENT_STEPS. */
export const MAX_APPROVAL_ROUNDS = 3

/**
 * Runs the agent; whenever it pauses on a tool-approval-request, asks the
 * developer and resumes with the matching tool-approval-response.
 */
export async function runWithApproval(
  agent: Agent<never, any, any, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
  prompt: string,
  decide: ApprovalDecider,
): Promise<AgentRun> {
  const messages: ModelMessage[] = [{ role: 'user', content: prompt }]
  const approvals: AgentRun['approvals'] = []
  let steps = 0

  for (let round = 0; round < MAX_APPROVAL_ROUNDS; round++) {
    const result = await agent.generate({ messages })
    steps += result.steps.length
    messages.push(...result.response.messages)

    const requests = result.content.filter((part) => part.type === 'tool-approval-request')
    if (requests.length === 0) return { text: result.text, steps, approvals }

    const responses: ToolApprovalResponse[] = []
    for (const request of requests) {
      const call = { toolName: request.toolCall.toolName, input: request.toolCall.input }
      const approved = await decide(call)
      approvals.push({ ...call, approved })
      responses.push({
        type: 'tool-approval-response',
        approvalId: request.approvalId,
        approved,
        ...(approved ? {} : { reason: 'Rejected by the developer' }),
      })
    }
    messages.push({ role: 'tool', content: responses })
  }

  throw new Error(`Agent still waiting for approvals after ${MAX_APPROVAL_ROUNDS} rounds`)
}