// [LAB5][Ex 1.1] ReelFeed — LOADING | SUCCESS | ERROR state machine + AbortController, stable _id keys
import { useEffect, useState } from 'react';
import { getJSON } from '../lib/api.js';
import { ReelCard } from './ReelCard.jsx';
import '../styles/Reels.css';

export function ReelFeed() {
  const [view, setView] = useState({ status: 'LOADING', data: null, error: null });
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getJSON('/api/v2/reels', { signal: controller.signal })
      .then((data) => setView({ status: 'SUCCESS', data, error: null }))
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setView({ status: 'ERROR', data: null, error: err.message });
      });
    return () => controller.abort();
  }, [retryTick]);

  // Reset to LOADING in the event handler (not inside the effect) to avoid a cascading render
  const retry = () => {
    setView({ status: 'LOADING', data: null, error: null });
    setRetryTick((t) => t + 1);
  };

  if (view.status === 'LOADING') {
    return (
      <section className="reel-feed state-panel skeleton" aria-busy="true" aria-label="Loading reels">
        <p>Loading handcam reels…</p>
      </section>
    );
  }
  if (view.status === 'ERROR') {
    return (
      <section className="reel-feed state-panel" role="alert">
        <p className="error-text">Could not load reels: {view.error}</p>
        <p>Make sure the server is running (<code>npm run dev</code>) and you have run <code>npm run seed</code>.</p>
        <button type="button" className="btn" onClick={retry}>Retry</button>
      </section>
    );
  }
  if (view.data.length === 0) {
    return (
      <section className="reel-feed state-panel">
        <p>No reels yet — run <code>npm run seed</code> in the server folder.</p>
      </section>
    );
  }
  return (
    <section className="reel-feed" aria-label="Handcam reels">
      {view.data.map((reel) => <ReelCard key={reel._id} reel={reel} />)}
    </section>
  );
}