import { usePulseState } from '../state/usePulse';

const LABEL = { live: 'Live', connecting: 'Connecting…', offline: 'Realtime off' } as const;

export function RealtimeBadge() {
  const { realtime } = usePulseState();
  return (
    <span className={`badge badge-${realtime}`} role="status" aria-label={`Realtime updates: ${LABEL[realtime]}`}>
      <span aria-hidden="true" className="dot" /> {LABEL[realtime]}
    </span>
  );
}
