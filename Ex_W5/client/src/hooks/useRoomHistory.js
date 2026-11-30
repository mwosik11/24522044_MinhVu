// [LAB5][Ex 2.1] Tải lịch sử phòng khi đổi phòng — AbortController chống race khi chuyển phòng nhanh
import { useEffect } from 'react';
import { getJSON } from '../lib/api.js';
import { useAppDispatch } from '../context/AppProvider.jsx';

export function useRoomHistory(roomId) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const controller = new AbortController();
    getJSON(`/api/v2/rooms/${encodeURIComponent(roomId)}/messages`, { signal: controller.signal })
      .then((messages) => dispatch({ type: 'SET_MESSAGES', payload: { roomId, messages } }))
      .catch((err) => {
        if (err.name !== 'AbortError') console.error('[history]', err.message);
      });
    return () => controller.abort();
  }, [roomId, dispatch]);
}