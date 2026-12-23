import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConsentDialog } from '../src/agent/ConsentDialog';
import { consentStore, requestHumanConsent, requestUserInteraction } from '../src/agent/consent';
import { registerTools, type WebMcpClient, type WebMcpTool } from '../src/agent/modelContext';
import { createPulseTools } from '../src/agent/pulseTools';
import { post } from './fixtures';

afterEach(() => {
  consentStore.resolve(false);
  vi.restoreAllMocks();
  delete (document as Document & { modelContext?: unknown }).modelContext;
});

const okJson = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const tool = (tools: WebMcpTool[], name: string) => tools.find((t) => t.name === name) as WebMcpTool;

function setup(token: string | null = 'id-token') {
  const deps = { getToken: vi.fn(async () => token), onPosted: vi.fn(), onSigned: vi.fn() };
  return { deps, tools: createPulseTools(deps) };
}

describe('consent gate', () => {
  it('allows only one pending request (an agent cannot stack dialogs) and aborting denies', async () => {
    const first = requestHumanConsent({ tool: 'a', title: 't', details: [] });
    await expect(requestHumanConsent({ tool: 'b', title: 't', details: [] })).resolves.toBe(false);
    consentStore.resolve(true);
    await expect(first).resolves.toBe(true);
    const controller = new AbortController();
    const pending = requestHumanConsent({ tool: 'c', title: 't', details: [] }, controller.signal);
    controller.abort();
    await expect(pending).resolves.toBe(false);
  });
  it('runs inside client.requestUserInteraction when the browser provides it', async () => {
    const requestUserInteractionSpy = vi.fn(async <T,>(callback: () => Promise<T>) => callback());
    const decision = requestUserInteraction({ requestUserInteraction: requestUserInteractionSpy as unknown as WebMcpClient['requestUserInteraction'] } as WebMcpClient, { tool: 'x', title: 't', details: [] });
    consentStore.resolve(true);
    await expect(decision).resolves.toBe(true);
    expect(requestUserInteractionSpy).toHaveBeenCalledOnce();
  });
  it('native <dialog> shows the exact action and defaults focus to Deny', async () => {
    render(<ConsentDialog />);
    let decision!: Promise<boolean>;
    act(() => {
      decision = requestHumanConsent({ tool: 'post_fan_reaction', title: 'Publish this reaction under your name?', details: ['“We go again”'] });
    });
    expect(await screen.findByRole('heading', { name: 'An AI agent wants to act for you' })).toBeInTheDocument();
    expect(screen.getByText('“We go again”')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Deny' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await expect(decision).resolves.toBe(true);
  });
});

describe('S3T Pulse WebMCP tools', () => {
  it('declares two read-only and two mutating tools with JSON schemas', () => {
    const { tools } = setup();
    expect(tools.map((t) => [t.name, t.annotations?.readOnlyHint])).toEqual([
      ['get_tracker_status', true],
      ['list_dossiers', true],
      ['sign_petition', false],
      ['post_fan_reaction', false]
    ]);
    expect(tool(tools, 'post_fan_reaction').inputSchema).toMatchObject({ type: 'object', required: ['body'], additionalProperties: false });
  });
  it('a declined mutation never reaches the API', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const { tools, deps } = setup();
    const call = tool(tools, 'post_fan_reaction').execute({ body: 'Sack the manager' });
    await vi.waitFor(() => expect(consentStore.getSnapshot()?.tool).toBe('post_fan_reaction'));
    consentStore.resolve(false);
    await expect(call).rejects.toThrow(/declined/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(deps.onPosted).not.toHaveBeenCalled();
  });
  it('an approved mutation posts with the user token and reports back', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(okJson(post(7)));
    const { tools, deps } = setup();
    const call = tool(tools, 'post_fan_reaction').execute({ body: 'We go again' });
    await vi.waitFor(() => expect(consentStore.getSnapshot()).not.toBeNull());
    consentStore.resolve(true);
    await expect(call).resolves.toEqual({ posted: true, id: 'p7' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/posts');
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer id-token');
    expect(JSON.parse(String(init.body))).toMatchObject({ body: 'We go again' });
    expect(deps.onPosted).toHaveBeenCalledWith(post(7));
  });
  it('refuses invalid arguments and signed-out users before asking for consent', async () => {
    const { tools } = setup(null);
    await expect(tool(tools, 'sign_petition').execute({ petitionId: '../../admin' })).rejects.toThrow(/Invalid input/);
    await expect(tool(tools, 'sign_petition').execute({ petitionId: 'riverside-playground-repair' })).rejects.toThrow(/not signed in/);
    await expect(tool(tools, 'post_fan_reaction').execute({ body: 'x', authorUid: 'victim' })).rejects.toThrow(/Invalid input/);
    expect(consentStore.getSnapshot()).toBeNull();
  });
  it('registers on document.modelContext and unregisters on abort (legacy builds too)', async () => {
    const registerTool = vi.fn();
    const unregisterTool = vi.fn();
    (document as Document & { modelContext?: unknown }).modelContext = { registerTool, unregisterTool };
    const controller = new AbortController();
    const names = await registerTools(setup().tools, controller.signal);
    expect(names).toHaveLength(4);
    controller.abort();
    expect(unregisterTool).toHaveBeenCalledTimes(4);
  });
});
