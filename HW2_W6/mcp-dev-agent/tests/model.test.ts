import { describe, expect, it } from 'vitest';
import { DEFAULT_MODEL, resolveModel } from '../src/agent/model.js';
import { pendingApprovals } from '../src/agent/session.js';

describe('resolveModel', () => {
  it('defaults to an Anthropic model and needs its key', () => {
    expect(DEFAULT_MODEL.startsWith('anthropic:')).toBe(true);
    expect(() => resolveModel(DEFAULT_MODEL, {})).toThrow(/ANTHROPIC_API_KEY/);
  });
  it('builds provider models from "provider:model-id"', () => {
    const anthropic = resolveModel('anthropic:claude-sonnet-5-5', { ANTHROPIC_API_KEY: 'test' });
    expect(anthropic).toMatchObject({ provider: expect.stringContaining('anthropic'), modelId: 'claude-sonnet-5-5' });
    const google = resolveModel('google:gemini-3-flash', { GOOGLE_GENERATIVE_AI_API_KEY: 'test' });
    expect(google).toMatchObject({ modelId: 'gemini-3-flash' });
  });
  it('rejects malformed specs and unknown providers', () => {
    expect(() => resolveModel('claude', { ANTHROPIC_API_KEY: 'x' })).toThrow(/must look like/);
    expect(() => resolveModel('openai:gpt', {})).toThrow(/Unknown provider/);
  });
});

describe('pendingApprovals', () => {
  it('keeps only human approval requests', () => {
    const requests = pendingApprovals([
      { type: 'text' },
      { type: 'tool-approval-request', approvalId: 'a1', toolCall: { toolName: 'propose_a11y_patch', input: { file: 'x.tsx' } } },
      { type: 'tool-approval-request', approvalId: 'a2', isAutomatic: true, toolCall: { toolName: 'x', input: {} } },
    ]);
    expect(requests).toEqual([{ approvalId: 'a1', toolName: 'propose_a11y_patch', input: { file: 'x.tsx' }, reason: undefined }]);
  });
});