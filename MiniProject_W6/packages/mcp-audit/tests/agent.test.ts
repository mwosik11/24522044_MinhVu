import { afterEach, describe, expect, it } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';
import type { LanguageModelV4GenerateResult } from '@ai-sdk/provider';
import { createAuditAgent, FINAL_REPORT_TOOL, MAX_AGENT_STEPS, reportFrom } from '../src/agent/auditAgent.js';
import { connectMcpTools } from '../src/agent/mcpTools.js';
import { TOOL_NAMES } from '../src/createServer.js';
import { FAKE_AWS_KEY, fixtureRepo } from './helpers.js';

const usage = { inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 5, text: 5, reasoning: 0 } };
let seq = 0;
const call = (toolName: string, input: unknown): LanguageModelV4GenerateResult => ({
  content: [{ type: 'tool-call', toolCallId: `c${++seq}`, toolName, input: JSON.stringify(input) }],
  finishReason: { unified: 'tool-calls', raw: 'tool_use' },
  usage,
  warnings: []
});
const scripted = (responses: LanguageModelV4GenerateResult[]) => {
  let i = 0;
  return new MockLanguageModelV4({ doGenerate: async () => responses[Math.min(i++, responses.length - 1)] as LanguageModelV4GenerateResult });
};

let close: (() => Promise<void>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
});
async function mcp() {
  const connected = await connectMcpTools({ ...(process.env as Record<string, string>), MCP_AUDIT_ROOT: await fixtureRepo() });
  close = () => connected.client.close();
  return connected.tools;
}

describe('custom MCP Server v2 over stdio', () => {
  it('exposes exactly the four read-only tools', async () => {
    const tools = await mcp();
    expect(Object.keys(tools).sort()).toEqual([...TOOL_NAMES].sort());
  });
});

describe('ToolLoopAgent with stopWhen predicates', () => {
  it('runs the audit tools, stops on final_report and returns a validated report', async () => {
    const tools = await mcp();
    const report = { verdict: 'fail', summary: 'Committed AWS key and gridfs-stream.', findings: [{ area: 'secrets', severity: 'critical', where: 'apps/api/src/config.ts:1', fix: 'Rotate the key and load it from the environment' }] };
    const model = scripted([call('scan_secrets', { path: '.' }), call('check_guardrails', {}), call(FINAL_REPORT_TOOL, report), call('scan_secrets', { path: '.' })]);
    const result = await createAuditAgent(model, tools).generate({ prompt: 'Audit the capstone.' });
    expect(result.steps).toHaveLength(3); // hasToolCall(final_report) stopped the loop — the 4th scripted call never ran
    expect(reportFrom(result.steps)).toEqual(report);
    const scan = result.steps[0]?.toolResults[0];
    expect(JSON.stringify(scan)).toContain('AWS_ACCESS_KEY');
    expect(JSON.stringify(scan)).not.toContain(FAKE_AWS_KEY);
  });

  it('is bounded by isStepCount when the model never reports', async () => {
    const tools = await mcp();
    const model = scripted([call('check_guardrails', {})]);
    const result = await createAuditAgent(model, tools).generate({ prompt: 'Audit the capstone.' });
    expect(result.steps).toHaveLength(MAX_AGENT_STEPS);
    expect(reportFrom(result.steps)).toBeNull();
  });

  it('a tool the agent was not given cannot run', async () => {
    const tools = await mcp();
    const model = scripted([call('delete_repository', {}), call(FINAL_REPORT_TOOL, { verdict: 'pass', summary: 'ok', findings: [] })]);
    const result = await createAuditAgent(model, tools).generate({ prompt: 'Audit.' });
    expect(result.steps[0]?.toolResults).toEqual([]);
    expect(JSON.stringify(result.steps[0]?.content)).toMatch(/tool-error|NoSuchTool|delete_repository/);
  });
});
