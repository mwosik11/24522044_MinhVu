// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreatePostInput, PostRecord } from '../../shared/postContract';
import App from './App';
import type { PostFeedDependencies } from './hooks/usePostFeed';
import { ApiError, NetworkError } from './lib/api';
import { createOfflinePostQueue, type OfflinePostQueue } from './lib/offlineQueue';

let queue: OfflinePostQueue;
let online = true;

const toServer = (input: CreatePostInput): PostRecord => ({
  _id: `mongo-${input.clientRequestId}`,
  authorUid: 'demo-user',
  clientRequestId: input.clientRequestId,
  caption: input.caption,
  mediaUrl: null,
  createdAt: new Date().toISOString(),
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

beforeEach(() => {
  queue = createOfflinePostQueue(`bonus1-ui-${crypto.randomUUID()}`);
  online = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function renderApp(send: NonNullable<PostFeedDependencies['send']>) {
  const user = userEvent.setup();
  render(<App dependencies={{ currentUid: 'demo-user', queue, send, load: async () => [] }} />);
  await screen.findByText('No posts yet');
  return user;
}

async function writeAndPublish(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(screen.getByLabelText("What's happening?"), text);
  await user.click(screen.getByRole('button', { name: 'Publish post' }));
}

describe('optimistic publish (useOptimistic + clientRequestId)', () => {
  it('shows the card immediately as Pending Sync, then swaps it for the server copy — one card total', async () => {
    const response = deferred<{ post: PostRecord; replayed: boolean }>();
    const send = vi.fn((_input: CreatePostInput) => response.promise);
    const user = await renderApp(send);

    await writeAndPublish(user, 'Hello optimistic world');
    const article = await screen.findByRole('article');
    expect(within(article).getByText('Pending Sync')).toBeInTheDocument();
    expect(screen.getByLabelText("What's happening?")).toHaveValue('');

    const sent = send.mock.calls[0]![0] as CreatePostInput;
    expect(sent.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);

    await act(async () => response.resolve({ post: toServer(sent), replayed: false }));
    await waitFor(() => expect(within(screen.getByRole('article')).getByText('Synchronized')).toBeInTheDocument());
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('a double-submit race in the same tick (before React re-renders) sends exactly one request', async () => {
    const response = deferred<{ post: PostRecord; replayed: boolean }>();
    const send = vi.fn((_input: CreatePostInput) => response.promise);
    const user = await renderApp(send);

    await user.type(screen.getByLabelText("What's happening?"), 'Only once');
    const form = screen.getByRole('button', { name: 'Publish post' }).closest('form')!;
    // Both submits run inside one act(): the second handler still sees the old caption
    // (no re-render in between), exactly like a fast double tap. Only the ref guard stops it.
    act(() => {
      form.requestSubmit();
      form.requestSubmit();
    });

    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => response.resolve({ post: toServer(send.mock.calls[0]![0] as CreatePostInput), replayed: false }));
    expect(await screen.findAllByRole('article')).toHaveLength(1);
  });

  it('disables the publish button while a request is in flight', async () => {
    const response = deferred<{ post: PostRecord; replayed: boolean }>();
    const send = vi.fn((_input: CreatePostInput) => response.promise);
    const user = await renderApp(send);

    await writeAndPublish(user, 'In flight');
    expect(screen.getByRole('button', { name: 'Publishing…' })).toBeDisabled();
    await act(async () => response.resolve({ post: toServer(send.mock.calls[0]![0] as CreatePostInput), replayed: false }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish post' })).toBeInTheDocument());
  });
});

describe('ghost rollback — permanent failures are explicit', () => {
  it('rolls the optimistic card back, restores the text and shows an error alert', async () => {
    const send = vi.fn(async (_input: CreatePostInput): Promise<{ post: PostRecord; replayed: boolean }> => { throw new ApiError('This clientRequestId was already used with a different payload.', 409, false); });
    const user = await renderApp(send);

    await writeAndPublish(user, 'Rejected text');

    expect(await screen.findByRole('alert')).toHaveTextContent('already used with a different payload');
    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument());
    expect(screen.getByLabelText("What's happening?")).toHaveValue('Rejected text');
    expect(await queue.list()).toHaveLength(0); // not silently queued
  });
});

describe('offline outbox (IndexedDB) + window "online" flush', () => {
  it('keeps a failed post as Pending Sync in IndexedDB and replays it with the SAME id when back online', async () => {
    online = false;
    const send = vi.fn(async (_input: CreatePostInput): Promise<{ post: PostRecord; replayed: boolean }> => {
      throw new NetworkError('Network unavailable. The post was kept for synchronization.');
    });
    const user = await renderApp(send);

    await writeAndPublish(user, 'Written on the subway');
    await waitFor(async () => expect(await queue.list()).toHaveLength(1));
    const [stored] = await queue.list();
    const card = await screen.findByRole('article');
    expect(within(card).getByText(/Pending Sync/)).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Discard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sync 1 pending' })).toBeInTheDocument();

    online = true;
    send.mockImplementation(async (input: CreatePostInput) => ({ post: toServer(input), replayed: true }));
    await act(async () => { window.dispatchEvent(new Event('online')); });

    await waitFor(() => expect(within(screen.getByRole('article')).getByText('Synchronized')).toBeInTheDocument());
    expect(send.mock.calls.at(-1)![0]).toMatchObject({ clientRequestId: stored!.clientRequestId });
    expect(await queue.list()).toHaveLength(0);
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('restores queued posts after a reload and lets the user discard one', async () => {
    online = false;
    await queue.enqueue({ clientRequestId: '5a1d1d1e-0000-4000-8000-000000000001', caption: 'From last session', mediaUrl: null });
    const send = vi.fn(async (input: CreatePostInput) => ({ post: toServer(input), replayed: false }));
    const user = userEvent.setup();
    render(<App dependencies={{ currentUid: 'demo-user', queue, send, load: async () => { throw new NetworkError('offline'); } }} />);

    const card = await screen.findByRole('article');
    expect(within(card).getByText('From last session')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Discard' }));

    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument());
    expect(await queue.list()).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
  });
});

describe('identity', () => {
  it('signed out: the composer is disabled and queued posts are NOT replayed', async () => {
    await queue.enqueue({ clientRequestId: '5a1d1d1e-0000-4000-8000-000000000002', caption: 'Waiting for login', mediaUrl: null }, undefined, 'demo-user');
    const send = vi.fn(async (input: CreatePostInput) => ({ post: toServer(input), replayed: false }));
    render(<App dependencies={{ currentUid: null, queue, send, load: async () => [] }} />);

    expect(await screen.findByText('Waiting for login')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish post' })).toBeDisabled();
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(send).not.toHaveBeenCalled();
  });

  it("never replays another account's queued post under the current identity", async () => {
    await queue.enqueue({ clientRequestId: '5a1d1d1e-0000-4000-8000-000000000003', caption: "Alice's draft", mediaUrl: null }, undefined, 'alice');
    const send = vi.fn(async (input: CreatePostInput) => ({ post: toServer(input), replayed: false }));
    render(<App dependencies={{ currentUid: 'bob', queue, send, load: async () => [] }} />);

    expect(await screen.findByText("Alice's draft")).toBeInTheDocument();
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(send).not.toHaveBeenCalled();
    expect(await queue.list()).toHaveLength(1);
  });
});
