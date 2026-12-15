import type { ModelMessage, ToolApprovalResponse } from 'ai';

/** What the human sees before allowing a mutating tool call. */
export interface ApprovalRequest {
  approvalId: string;
  toolName: string;
  input: unknown;
  reason: string | undefined;
}

export type Approver = (request: ApprovalRequest) => Promise<boolean>;

export interface ApprovalDecision extends ApprovalRequest {
  approved: boolean;
}

/** Minimal surface of ToolLoopAgent.generate that the session needs (easy to fake in tests). */
interface ContentPart {
  type: string;
  approvalId?: string;
  isAutomatic?: boolean;
  reason?: string;
  toolCall?: { toolName: string; input: unknown };
}

export interface GenerateLike {
  generate(options: { messages: ModelMessage[] }): Promise<{
    text: string;
    content: ContentPart[];
    responseMessages: ModelMessage[];
    steps: unknown[];
  }>;
}

export interface SessionResult {
  text: string;
  totalSteps: number;
  rounds: number;
  decisions: ApprovalDecision[];
  stoppedByRoundLimit: boolean;
}

/** Each approval resumes the loop; this bounds the resumptions as well. */
export const MAX_APPROVAL_ROUNDS = 5;

export function pendingApprovals(content: ContentPart[]): ApprovalRequest[] {
  return content
    .filter((part) => part.type === 'tool-approval-request' && !part.isAutomatic && part.approvalId && part.toolCall)
    .map((part) => ({
      approvalId: part.approvalId as string,
      toolName: part.toolCall?.toolName ?? 'unknown',
      input: part.toolCall?.input,
      reason: part.reason,
    }));
}

/**
 * Runs the agent until it finishes. When the loop stops on a `tool-approval-request`,
 * every request is shown to the human; the decisions are appended as
 * `tool-approval-response` parts and the loop resumes. Denied calls never execute.
 */
export async function runQaSession(agent: GenerateLike, prompt: string, approve: Approver): Promise<SessionResult> {
  const messages: ModelMessage[] = [{ role: 'user', content: prompt }];
  const decisions: ApprovalDecision[] = [];
  let totalSteps = 0;

  for (let round = 1; round <= MAX_APPROVAL_ROUNDS; round += 1) {
    const result = await agent.generate({ messages });
    totalSteps += result.steps.length;
    messages.push(...result.responseMessages);

    const requests = pendingApprovals(result.content);
    if (requests.length === 0) {
      return { text: result.text, totalSteps, rounds: round, decisions, stoppedByRoundLimit: false };
    }

    const responses: ToolApprovalResponse[] = [];
    for (const request of requests) {
      const approved = await approve(request).catch(() => false); // any failure = deny
      decisions.push({ ...request, approved });
      responses.push({
        type: 'tool-approval-response',
        approvalId: request.approvalId,
        approved,
        reason: approved ? 'Approved by developer' : 'Denied by developer',
      });
    }
    messages.push({ role: 'tool', content: responses });
  }

  return {
    text: 'Stopped: too many approval rounds.',
    totalSteps,
    rounds: MAX_APPROVAL_ROUNDS,
    decisions,
    stoppedByRoundLimit: true,
  };
}