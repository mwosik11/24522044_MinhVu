import type { FeedState } from '../feed/types';
import { formatClock } from '../lib/format';

interface Props {
  state: FeedState;
  pollSeconds: number;
  onRefresh: () => void;
}

export function LiveStatus({ state, pollSeconds, onRefresh }: Props) {
  return (
    <div className="live-status">
      <p role="status" data-testid="live-status">
        {state.mode === 'demo' ? <strong>Chế độ mô phỏng trận đấu · </strong> : null}
        {state.updatedAt === null
          ? 'Đang tải dữ liệu…'
          : `Cập nhật lúc ${formatClock(state.updatedAt)}${state.mode === 'live' ? `, tự làm mới mỗi ${pollSeconds} giây` : ''}.`}
        {state.stale && state.error ? <span className="warning"> Không làm mới được ({state.error}), đang hiển thị dữ liệu cũ.</span> : null}
      </p>
      <button type="button" onClick={onRefresh}>
        Làm mới
      </button>
    </div>
  );
}