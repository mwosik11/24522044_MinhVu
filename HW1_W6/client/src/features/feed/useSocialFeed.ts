import { useCallback, useEffect, useEffectEvent, useReducer, useState, type Dispatch } from 'react';
import { fetchPosts } from '../../lib/postsApi';
import { clientEnv } from '../../lib/env';
import { feedReducer, initialFeedState, type FeedAction, type FeedState } from './feedReducer';
import { usePusherDelta, type LiveStatus } from './usePusherDelta';
import type { Post } from '../../types/post';

export interface SocialFeed {
  state: FeedState;
  dispatch: Dispatch<FeedAction>;
  live: LiveStatus;
  reload: () => void;
}

export function useSocialFeed(load: (signal: AbortSignal) => Promise<Post[]> = fetchPosts): SocialFeed {
  const [state, dispatch] = useReducer(feedReducer, initialFeedState);
  const [reloadTick, setReloadTick] = useState(0);

  // Read the latest loader without making it a dependency: an inline arrow passed
  // by a caller must not trigger a refetch on every render.
  const runLoad = useEffectEvent((signal: AbortSignal) => load(signal));

  useEffect(() => {
    const controller = new AbortController();
    dispatch({ type: 'LOAD_START' });
    runLoad(controller.signal)
      .then((posts) => dispatch({ type: 'LOAD_SUCCESS', posts }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return; // unmounted or superseded: not an error
        dispatch({ type: 'LOAD_FAILURE', error: err instanceof Error ? err.message : 'Không tải được bảng tin' });
      });
    return () => controller.abort();
  }, [reloadTick]);

  const onRemoteInsert = useCallback((post: Post) => dispatch({ type: 'REMOTE_INSERTED', post }), []);
  const live = usePusherDelta(clientEnv.pusher, onRemoteInsert);

  const reload = useCallback(() => setReloadTick((t) => t + 1), []);

  return { state, dispatch, live, reload };
}