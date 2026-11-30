// [LAB5][Ex 2.1] Fixes the legacy Slide 16 WebSocket leak:
// deps are ONLY [roomId, dispatch] (never messages) + cleanup unbind_all → unsubscribe → disconnect
import { useEffect } from 'react';
import Pusher from 'pusher-js';
import { useAppDispatch } from '../context/AppProvider.jsx';

export const CHAT_EVENT = 'chat-message'; // must match server/src/realtime/pusher.js

export function useRealtimeRoom(roomId) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const key = import.meta.env.VITE_PUSHER_KEY;
    if (!key) {
      console.warn('[realtime] VITE_PUSHER_KEY missing — realtime disabled');
      return undefined;
    }
    const channelName = `room-${roomId}`;
    const pusher = new Pusher(key, { cluster: import.meta.env.VITE_PUSHER_CLUSTER });
    const channel = pusher.subscribe(channelName);
    channel.bind(CHAT_EVENT, (data) => dispatch({ type: 'APPEND_MESSAGE', payload: data }));

    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      pusher.disconnect();
    };
  }, [roomId, dispatch]);
}