import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';
import type { LanguageModelV4GenerateResult } from '@ai-sdk/provider';
import { createQaAgent, MAX_AGENT_STEPS, QA_TOOL_APPROVAL } from '../src/agent/qaAgent.js';
import { connectMcpTools, type ConnectedTools } from '../src/agent/mcpTools.js';
import { runQaSession, type ApprovalRequest } from '../src/agent/session.js';
import { demoWorkspace } from './helpers.js';

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
};

let callSeq = 0;
function toolCall(toolName: string, input: unknown): LanguageModelV4GenerateResult {
  callSeq += 1;
  return {
    content: [{ type: 'tool-call', toolCallId: `call-${callSeq}`, toolName, input: JSON.stringify(input) }],
    finishReason: { unified: 'tool-calls', raw: 'tool_use' },
    usage,
    warnings: [],
  };
}

function text(value: string): LanguageModelV4GenerateResult {
  return { content: [{ type: 'text', text: value }], finishReason: { unified: 'stop', raw: 'end_turn' }, usage, warnings: [] };
}

/** Scripted model: returns the next response on every call. */
function scriptedModel(responses: LanguageModelV4GenerateResult[]) {
  let i = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      const next = responses[Math.min(i, responses.length - 1)] as LanguageModelV4GenerateResult;
      i += 1;
      return next;
    },
  });
}

let connected: ConnectedTools | undefined;
afterEach(async () => {
  await connected?.client.close();
  connected = undefined;
});

async function setup() {
  const { root } = await demoWorkspace();
  connected = await connectMcpTools({ ...(process.env as Record<string, string>), MCP_WORKSPACE_ROOT: root, MCP_LOG_LEVEL: 'error' });
  const target = path.join(root, 'src/EvidenceCard.tsx');
  return { root, target, original: await readFile(target, 'utf8'), tools: connected.tools };
}

describe('QA agent safety contract', () => {
  it('pins the approval policy: read-only tools autonomous, patch tool needs a human', () => {
    expect(QA_TOOL_APPROVAL.scan_env_secrets).toBe('not-applicable');
    expect(QA_TOOL_APPROVAL.audit_wcag_route).toBe('not-applicable');
    expect(QA_TOOL_APPROVAL.propose_a11y_patch.type).toBe('user-approval');
    expect(MAX_AGENT_STEPS).toBe(15);
  });

  it('discovers the three MCP tools over stdio', async () => {
    const { tools } = await setup();
    expect(Object.keys(tools).sort()).toEqual(['audit_wcag_route', 'propose_a11y_patch', 'scan_env_secrets']);
  });

  it('runs read-only tools on its own but stops before writing, then writes only after approval', async () => {
    const { target, original, tools } = await setup();
    const model = scriptedModel([
      toolCall('scan_env_secrets', { dir: '.' }),
      toolCall('propose_a11y_patch', { file: 'src/EvidenceCard.tsx', dryRun: false }),
      text('## Report\nSecrets: 8 findings. Patches: EvidenceCard fixed.'),
    ]);
    const agent = createQaAgent(model, tools);

    const asked: ApprovalRequest[] = [];
    let contentWhenAsked = '';
    const result = await runQaSession(agent, 'Audit and fix src/EvidenceCard.tsx', async (request) => {
      asked.push(request);
      contentWhenAsked = await readFile(target, 'utf8'); // nothing written yet
      return true;
    });

    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ toolName: 'propose_a11y_patch', input: { file: 'src/EvidenceCard.tsx', dryRun: false } });
    expect(asked[0]?.reason).toMatch(/writes source files/);
    expect(contentWhenAsked).toBe(original);

    const patched = await readFile(target, 'utf8');
    expect(patched).not.toBe(original);
    expect(patched).toContain('<button type="button" className="verify"');
    expect(result.decisions).toEqual([expect.objectContaining({ approved: true })]);
    expect(result.text).toContain('## Report');
  });

  it('never writes when the human denies, and the model is told why', async () => {
    const { target, original, tools } = await setup();
    const model = scriptedModel([
      toolCall('propose_a11y_patch', { file: 'src/EvidenceCard.tsx', dryRun: false }),
      text('Understood: patch was denied, no files changed.'),
    ]);
    const agent = createQaAgent(model, tools);

    const result = await runQaSession(agent, 'Fix src/EvidenceCard.tsx', async () => false);

    expect(await readFile(target, 'utf8')).toBe(original);
    expect(result.decisions).toEqual([expect.objectContaining({ toolName: 'propose_a11y_patch', approved: false })]);
    const lastPrompt = JSON.stringify(model.doGenerateCalls.at(-1)?.prompt);
    expect(lastPrompt).toContain('Denied by developer');
  });

  it('treats an approver crash as a denial', async () => {
    const { target, original, tools } = await setup();
    const agent = createQaAgent(
      scriptedModel([toolCall('propose_a11y_patch', { file: 'src/EvidenceCard.tsx' }), text('ok')]),
      tools,
    );
    await runQaSession(agent, 'Fix it', async () => {
      throw new Error('terminal closed');
    });
    expect(await readFile(target, 'utf8')).toBe(original);
  });

  it(`stops a runaway loop after exactly ${MAX_AGENT_STEPS} steps`, async () => {
    const { tools } = await setup();
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCall('scan_env_secrets', { dir: '.' }) });
    const agent = createQaAgent(model, tools);

    const result = await agent.generate({ prompt: 'Scan forever' });

    expect(result.steps).toHaveLength(MAX_AGENT_STEPS);
    expect(model.doGenerateCalls).toHaveLength(MAX_AGENT_STEPS);
  });
});