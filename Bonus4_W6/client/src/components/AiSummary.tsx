import { useId, useState } from 'react';
import { useTokenStream, type RenderMode } from '../hooks/useTokenStream';

const STATUS_TEXT = {
  idle: 'Chưa chạy.',
  streaming: 'Đang tạo tóm tắt…',
  done: 'Đã tạo xong tóm tắt.',
  stopped: 'Đã dừng.',
  error: 'Lỗi khi tạo tóm tắt.',
} as const;

/**
 * AI summary panel. The streaming text itself is NOT a live region (a screen reader would read
 * every token); only the start/finish status is announced, and the region is aria-busy meanwhile.
 */
export function AiSummary() {
  const [mode, setMode] = useState<RenderMode>('batched');
  const [flagged, setFlagged] = useState(0);
  const stream = useTokenStream('/api/v1/ai/summary', mode);
  const modeId = useId();
  const streaming = stream.status === 'streaming';

  return (
    <section className="card" aria-labelledby="ai-title">
      <h2 id="ai-title">Tóm tắt bằng AI (streaming)</h2>
      <div className="actions">
        <button type="button" className="primary" onClick={() => void stream.start()} aria-disabled={streaming || undefined}>
          {stream.status === 'idle' ? 'Tạo tóm tắt' : 'Tạo lại'}
        </button>
        <button type="button" onClick={stream.stop} aria-disabled={!streaming || undefined}>
          Dừng
        </button>
        {/* Interaction target used to measure INP while tokens stream in */}
        <button type="button" onClick={() => setFlagged((n) => n + 1)} data-testid="flag-button">
          Đánh dấu quan trọng ({flagged})
        </button>
      </div>

      <div className="checkbox-row">
        <input
          id={modeId}
          type="checkbox"
          checked={mode === 'naive'}
          onChange={(e) => setMode(e.target.checked ? 'naive' : 'batched')}
          disabled={streaming}
        />
        <label htmlFor={modeId}>So sánh: cập nhật giao diện cho từng token (không tối ưu)</label>
      </div>

      <p role="status" className="hint" data-testid="ai-status">
        {STATUS_TEXT[stream.status]}
        {stream.error ? ` ${stream.error}` : ''}
      </p>
      <div className="ai-output" aria-busy={streaming} aria-label="Nội dung tóm tắt" role="region" data-testid="ai-output">
        {stream.text || <span className="placeholder">Bấm “Tạo tóm tắt” để bắt đầu.</span>}
      </div>
      <p className="hint" data-testid="ai-stats" data-tokens={stream.tokens} data-updates={stream.updates}>
        {stream.tokens} token → {stream.updates} lần cập nhật giao diện ({mode === 'batched' ? 'gộp theo khung hình' : 'từng token'}).
      </p>
    </section>
  );
}