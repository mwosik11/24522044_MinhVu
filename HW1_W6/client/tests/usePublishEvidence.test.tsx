import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { usePublishEvidence } from '../src/features/upload/usePublishEvidence';
import type { FeedAction } from '../src/features/feed/feedReducer';
import type { SignedUpload } from '../src/types/post';
import { ApiError } from '../src/lib/apiClient';
import { UploadError } from '../src/lib/uploadToStorage';
import { makePost } from './fixtures';

const signed: Extract<SignedUpload, { provider: 'r2' }> = {
  provider: 'r2',
  method: 'PUT',
  uploadUrl: 'https://bucket.r2.cloudflarestorage.com/k?sig=1',
  headers: { 'Content-Type': 'image/png' },
  publicUrl: 'https://cdn.example/evidence/alice/k.png',
  key: 'evidence/alice/k.png',
  expiresIn: 120,
};

const user = { uid: 'alice', displayName: 'Alice', photoURL: null };
const file = new File(['x'], 'p.png', { type: 'image/png' });

function setup(api: Partial<Parameters<typeof usePublishEvidence>[0]['api']> = {}) {
  const actions: FeedAction[] = [];
  const dispatch = vi.fn((a: FeedAction) => void actions.push(a));
  const getIdToken = vi.fn(async () => 'tok.en.x');
  const full = {
    sign: vi.fn(async () => signed),
    upload: vi.fn(async (_s: SignedUpload, _f: File, o?: { onProgress?: (p: number) => void }) => {
      o?.onProgress?.(50);
      return signed.publicUrl;
    }),
    create: vi.fn(async (body: { caption: string; mediaUrl: string; clientRequestId: string }) =>
      makePost({ caption: body.caption, mediaUrl: body.mediaUrl, clientRequestId: body.clientRequestId }),
    ),
    ...api,
  };
  const hook = renderHook(() => usePublishEvidence({ dispatch, getIdToken, user, api: full as never }));
  return { hook, actions, api: full, getIdToken };
}

describe('usePublishEvidence', () => {
  it('sign → direct upload → create, with an optimistic card confirmed at the end', async () => {
    const { hook, actions, api, getIdToken } = setup();
    act(() => hook.result.current.publish(file, 'image/png', 'Clip 1'));

    expect(actions[0]).toMatchObject({ type: 'OPTIMISTIC_ADD', post: { caption: 'Clip 1', username: 'Alice' } });
    await waitFor(() => expect(hook.result.current.state.phase).toBe('done'));

    const id = (actions[0] as Extract<FeedAction, { type: 'OPTIMISTIC_ADD' }>).post.clientRequestId;
    expect(api.sign).toHaveBeenCalledWith({ type: 'image/png', size: 1 }, getIdToken, expect.any(AbortSignal));
    expect(api.upload).toHaveBeenCalledWith(signed, file, expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(api.create).toHaveBeenCalledWith(
      { caption: 'Clip 1', mediaUrl: signed.publicUrl, clientRequestId: id },
      getIdToken,
      expect.any(AbortSignal),
    );
    expect(actions.at(-1)).toMatchObject({ type: 'OPTIMISTIC_CONFIRM', clientRequestId: id });
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });

  it('marks the card failed on a 401 and retries with the SAME clientRequestId', async () => {
    const create = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(401, 'Invalid or expired token'))
      .mockImplementation(async (body: { clientRequestId: string }) => makePost({ clientRequestId: body.clientRequestId }));
    const { hook, actions } = setup({ create });

    act(() => hook.result.current.publish(file, 'image/png', 'Clip 2'));
    await waitFor(() => expect(hook.result.current.state.phase).toBe('error'));
    expect(hook.result.current.state.message).toBe('Invalid or expired token');
    const failed = actions.find((a) => a.type === 'OPTIMISTIC_FAIL');
    expect(failed).toBeDefined();
    const id = (failed as Extract<FeedAction, { type: 'OPTIMISTIC_FAIL' }>).clientRequestId;

    act(() => hook.result.current.retry(id));
    await waitFor(() => expect(hook.result.current.state.phase).toBe('done'));
    expect(create.mock.calls[0]?.[0].clientRequestId).toBe(id);
    expect(create.mock.calls[1]?.[0].clientRequestId).toBe(id);
    expect(actions.map((a) => a.type)).toEqual([
      'OPTIMISTIC_ADD',
      'OPTIMISTIC_FAIL',
      'OPTIMISTIC_RETRY',
      'OPTIMISTIC_CONFIRM',
    ]);
  });

  it('cancel aborts the upload and removes the optimistic card', async () => {
    const upload = vi.fn(
      (_s: SignedUpload, _f: File, o?: { signal?: AbortSignal }) =>
        new Promise<string>((_resolve, reject) => {
          o?.signal?.addEventListener('abort', () => reject(new UploadError('Đã hủy tải lên', true)));
        }),
    );
    const { hook, actions } = setup({ upload });
    act(() => hook.result.current.publish(file, 'image/png', 'Clip 3'));
    await waitFor(() => expect(hook.result.current.state.phase).toBe('uploading'));
    expect(hook.result.current.busy).toBe(true);

    act(() => hook.result.current.cancel());
    await waitFor(() => expect(actions.at(-1)?.type).toBe('OPTIMISTIC_DISMISS'));
    expect(hook.result.current.state.message).toBe('Đã hủy tải lên.');
  });

  it('ignores a second publish while one is in flight (no double submit)', async () => {
    const { hook, api } = setup();
    act(() => {
      hook.result.current.publish(file, 'image/png', 'A');
      hook.result.current.publish(file, 'image/png', 'B');
    });
    await waitFor(() => expect(hook.result.current.state.phase).toBe('done'));
    expect(api.sign).toHaveBeenCalledOnce();
  });
});