import { useCallback, useEffect, useRef, useState, type Dispatch } from 'react';
import { createPost, requestUploadSignature } from '../../lib/postsApi';
import { uploadToStorage, UploadError } from '../../lib/uploadToStorage';
import type { AcceptedType } from '../../lib/imageValidation';
import type { TokenProvider } from '../../lib/apiClient';
import type { FeedAction } from '../feed/feedReducer';
import type { SessionUser } from '../auth/authContext';

export type PublishPhase = 'idle' | 'signing' | 'uploading' | 'saving' | 'done' | 'error';

export interface PublishState {
  phase: PublishPhase;
  progress: number;
  message: string | null;
}

interface Draft {
  file: File;
  type: AcceptedType;
  caption: string;
  previewUrl: string;
}

interface Deps {
  dispatch: Dispatch<FeedAction>;
  getIdToken: TokenProvider;
  user: SessionUser | null;
  /** Injectable for tests */
  api?: {
    sign: typeof requestUploadSignature;
    upload: typeof uploadToStorage;
    create: typeof createPost;
  };
}

const defaultApi = { sign: requestUploadSignature, upload: uploadToStorage, create: createPost };
const IDLE: PublishState = { phase: 'idle', progress: 0, message: null };

/**
 * sign → direct upload → commit metadata, with an optimistic card in the feed.
 * The same clientRequestId is reused on retry, so the server never stores a duplicate.
 */
export function usePublishEvidence({ dispatch, getIdToken, user, api = defaultApi }: Deps) {
  const [state, setState] = useState<PublishState>(IDLE);
  const drafts = useRef(new Map<string, Draft>());
  const inFlight = useRef<AbortController | null>(null);

  const run = useCallback(
    async (clientRequestId: string) => {
      const draft = drafts.current.get(clientRequestId);
      if (!draft) return;

      const controller = new AbortController();
      inFlight.current = controller;
      const { signal } = controller;

      try {
        setState({ phase: 'signing', progress: 0, message: 'Đang xin chữ ký tải lên…' });
        const signed = await api.sign({ type: draft.type, size: draft.file.size }, getIdToken, signal);

        setState({ phase: 'uploading', progress: 0, message: 'Đang tải ảnh lên kho lưu trữ…' });
        const mediaUrl = await api.upload(signed, draft.file, {
          signal,
          onProgress: (progress) => setState((s) => (s.phase === 'uploading' ? { ...s, progress } : s)),
        });

        setState({ phase: 'saving', progress: 100, message: 'Đang lưu bài đăng…' });
        const post = await api.create({ caption: draft.caption, mediaUrl, clientRequestId }, getIdToken, signal);

        dispatch({ type: 'OPTIMISTIC_CONFIRM', clientRequestId, post });
        URL.revokeObjectURL(draft.previewUrl);
        drafts.current.delete(clientRequestId);
        setState({ phase: 'done', progress: 100, message: 'Đã đăng bằng chứng.' });
      } catch (err) {
        const aborted = signal.aborted || (err instanceof UploadError && err.aborted);
        if (aborted) {
          dispatch({ type: 'OPTIMISTIC_DISMISS', clientRequestId });
          URL.revokeObjectURL(draft.previewUrl);
          drafts.current.delete(clientRequestId);
          setState({ phase: 'idle', progress: 0, message: 'Đã hủy tải lên.' });
          return;
        }
        const message = err instanceof Error ? err.message : 'Đăng bài thất bại';
        dispatch({ type: 'OPTIMISTIC_FAIL', clientRequestId, error: message });
        setState({ phase: 'error', progress: 0, message });
      } finally {
        if (inFlight.current === controller) inFlight.current = null;
      }
    },
    [api, dispatch, getIdToken],
  );

  const publish = useCallback(
    (file: File, type: AcceptedType, caption: string) => {
      if (!user || inFlight.current) return;
      const clientRequestId = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      drafts.current.set(clientRequestId, { file, type, caption, previewUrl });

      const now = new Date().toISOString();
      dispatch({
        type: 'OPTIMISTIC_ADD',
        previewUrl,
        post: {
          _id: `local-${clientRequestId}`,
          authorUid: user.uid,
          username: user.displayName,
          authorPhotoUrl: user.photoURL,
          caption,
          mediaUrl: 'https://local.invalid/pending',
          clientRequestId,
          createdAt: now,
          updatedAt: now,
        },
      });
      void run(clientRequestId);
    },
    [dispatch, run, user],
  );

  const retry = useCallback(
    (clientRequestId: string) => {
      if (inFlight.current || !drafts.current.has(clientRequestId)) return;
      dispatch({ type: 'OPTIMISTIC_RETRY', clientRequestId });
      void run(clientRequestId);
    },
    [dispatch, run],
  );

  const dismiss = useCallback(
    (clientRequestId: string) => {
      const draft = drafts.current.get(clientRequestId);
      if (draft) URL.revokeObjectURL(draft.previewUrl);
      drafts.current.delete(clientRequestId);
      dispatch({ type: 'OPTIMISTIC_DISMISS', clientRequestId });
    },
    [dispatch],
  );

  const cancel = useCallback(() => inFlight.current?.abort(), []);
  const reset = useCallback(() => setState(IDLE), []);

  // Unmount: stop the network work and free every preview blob
  useEffect(() => {
    const pending = drafts.current;
    return () => {
      inFlight.current?.abort();
      for (const draft of pending.values()) URL.revokeObjectURL(draft.previewUrl);
      pending.clear();
    };
  }, []);

  const busy = state.phase === 'signing' || state.phase === 'uploading' || state.phase === 'saving';
  return { state, busy, publish, retry, dismiss, cancel, reset };
}