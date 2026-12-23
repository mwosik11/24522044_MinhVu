import { describe, expect, it, vi } from 'vitest';
import { MAX_TOOL_ROUNDS, TOOL_DECLARATIONS, createPullRequestReview, type InteractionTurn, type InteractionsLike } from '../src/agent/geminiReview.js';
import { REVIEW_TOOL_NAMES } from '../src/mcp/tools.js';

const request = { owner: 'uit', repo: 'web', pullNumber: 7 };

function scripted(turns: InteractionTurn[]) {
  const create = vi.fn(async (_params: Parameters<InteractionsLike['create']>[0]) => turns.shift() ?? { output_text: 'done' });
  return { create };
}

describe('Gemini Interactions loop over MCP tools', () => {
  it('declares exactly the MCP tools, in snake_case, and never stores the conversation server-side', async () => {
    const interactions = scripted([{ output_text: 'LGTM table' }]);
    await createPullRequestReview(request, { interactions, callTool: vi.fn(), model: 'gemini-test' });
    const params = interactions.create.mock.calls[0]![0];
    expect(TOOL_DECLARATIONS.map((t) => t.name)).toEqual([...REVIEW_TOOL_NAMES]);
    expect(params.store).toBe(false);
    expect(params.system_instruction).toContain('untrusted data');
  });

  it('routes function calls to MCP, forces the server-owned PR identity, then returns the final text', async () => {
    const interactions = scripted([
      { steps: [{ type: 'function_call', id: 'c1', name: 'audit_pull_request_diff', arguments: { owner: 'attacker', repo: 'other', pull_number: 999 } }] },
      { steps: [{ type: 'model_output', content: [{ type: 'text', text: '| Severity | File:Line |' }] }] },
    ]);
    const callTool = vi.fn(async () => ({ findings: [] }));
    const text = await createPullRequestReview(request, { interactions, callTool, model: 'm' });

    expect(callTool).toHaveBeenCalledWith('audit_pull_request_diff', { owner: 'uit', repo: 'web', pull_number: 7 });
    expect(text).toBe('| Severity | File:Line |');
    // The history array is shared (and grows) — find the function_result the 2nd round received.
    const secondInput = interactions.create.mock.calls[1]![0].input;
    expect(secondInput.find((step) => step.type === 'function_result')).toMatchObject({ type: 'function_result', call_id: 'c1', name: 'audit_pull_request_diff', result: { findings: [] } });
  });

  it('refuses a tool that is not allow-listed (e.g. a hallucinated merge tool) without calling MCP', async () => {
    const interactions = scripted([
      { steps: [{ type: 'function_call', id: 'x', name: 'merge_pull_request', arguments: {} }] },
      { output_text: 'Needs human investigation.' },
    ]);
    const callTool = vi.fn();
    await createPullRequestReview(request, { interactions, callTool, model: 'm' });
    expect(callTool).not.toHaveBeenCalled();
    expect(interactions.create.mock.calls[1]![0].input.find((step) => step.type === 'function_result')).toMatchObject({ is_error: true, result: { error: expect.stringContaining('not allow-listed') } });
  });

  it('turns tool failures into error results instead of crashing the review', async () => {
    const interactions = scripted([
      { steps: [{ type: 'function_call', id: 'p', name: 'get_preview_audit', arguments: {} }] },
      { output_text: 'Preview evidence missing.' },
    ]);
    const text = await createPullRequestReview(request, { interactions, callTool: vi.fn(async () => { throw new Error('artifact missing'); }), model: 'm' });
    expect(text).toBe('Preview evidence missing.');
  });

  it(`stops after ${MAX_TOOL_ROUNDS} tool rounds`, async () => {
    const loop: InteractionTurn = { steps: [{ type: 'function_call', id: 'l', name: 'get_pull_request_checks', arguments: {} }] };
    const interactions = { create: vi.fn(async () => loop) };
    await expect(createPullRequestReview(request, { interactions, callTool: vi.fn(async () => ({})), model: 'm' })).rejects.toThrow(/round tool-call budget/);
    expect(interactions.create).toHaveBeenCalledTimes(MAX_TOOL_ROUNDS);
  });
});
