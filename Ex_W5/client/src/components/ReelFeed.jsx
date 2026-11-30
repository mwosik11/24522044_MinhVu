// [LAB5][Ex 1.1] ReelFeed — FSM LOADING | SUCCESS | ERROR + AbortController, key ổn định _id
import { useEffect, useState } from 'react';
import { getJSON } from '../lib/api.js';
import { ReelCard } from './ReelCard.jsx';
import '../styles/Reels.css';

export function ReelFeed() {
  const [view, setView] = useState({ status: 'LOADING', data: null, error: null });
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setView({ status: 'LOADING', data: null, error: null });
    getJSON('/api/v2/reels', { signal: controller.signal })
      .then((data) => setView({ status: 'SUCCESS', data, error: null }))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setView({ status: 'ERROR', data: null, error: err.message });
      });
    return () => controller.abort();
  }, [retryTick]);

  if (view.status === 'LOADING') {
    return (
      <section className="reel-feed state-panel skeleton" aria-busy="true" aria-label="Đang tải reels">
        <p>Đang tải handcam reels…</p>
      </section>
    );
  }
  if (view.status === 'ERROR') {
    return (
      <section className="reel-feed state-panel" role="alert">
        <p className="error-text">Không tải được reels: {view.error}</p>
        <p>Kiểm tra server đang chạy (<code>npm run dev</code>) và đã <code>npm run seed</code>.</p>
        <button type="button" className="btn" onClick={() => setRetryTick((t) => t + 1)}>Thử lại</button>
      </section>
    );
  }
  if (view.data.length === 0) {
    return (
      <section className="reel-feed state-panel">
        <p>Chưa có reel nào — chạy <code>npm run seed</code> trong thư mục server.</p>
      </section>
    );
  }
  return (
    <section className="reel-feed" aria-label="Handcam reels">
      {view.data.map((reel) => <ReelCard key={reel._id} reel={reel} />)}
    </section>
  );
}