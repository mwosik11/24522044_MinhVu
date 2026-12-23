import { useEffect } from 'react';
import { REALTIME_CHANNELS, REALTIME_EVENT, RealtimeEventSchema, type RealtimeCollection } from '@s3t/contracts';
import { config } from '../lib/config';
import { usePulseDispatch } from '../state/usePulse';

/**
 * Subscribes to the four Pusher channels fed by the API's MongoDB Change Streams. Every payload is
 * validated with Zod before it is dispatched; without a Pusher key the app stays fully usable (offline badge).
 */
export function useRealtime(): void {
  const dispatch = usePulseDispatch();
  useEffect(() => {
    if (!config.pusher) return;
    const pusherConfig = config.pusher;
    let disposed = false;
    let disconnect: (() => void) | undefined;
    dispatch({ type: 'realtime/status', status: 'connecting' });
    void import('pusher-js').then(({ default: Pusher }) => {
      if (disposed) return;
      const pusher = new Pusher(pusherConfig.key, { cluster: pusherConfig.cluster });
      pusher.connection.bind('state_change', ({ current }: { current: string }) =>
        dispatch({ type: 'realtime/status', status: current === 'connected' ? 'live' : current === 'connecting' ? 'connecting' : 'offline' })
      );
      for (const collection of Object.keys(REALTIME_CHANNELS) as RealtimeCollection[]) {
        pusher.subscribe(REALTIME_CHANNELS[collection]).bind(REALTIME_EVENT, (payload: unknown) => {
          const event = RealtimeEventSchema.safeParse(payload);
          if (event.success) dispatch({ type: 'realtime/event', event: event.data });
        });
      }
      disconnect = () => pusher.disconnect();
    });
    return () => {
      disposed = true;
      disconnect?.();
      dispatch({ type: 'realtime/status', status: 'offline' });
    };
  }, [dispatch]);
}
