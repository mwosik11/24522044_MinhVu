import { useMemo } from 'react'
import { calcZoneDelta, formatSigned, getFpsBadge } from '../utils/telemetry.js'

const BADGE_LABEL = {
  NOMINAL: 'Stable 60fps ±1%',
  MARGINAL: 'Jitter between 55 and 59 fps',
  DESYNC: 'Audio/video desync below 55 fps',
}

export function RecoilTelemetryHud({ telemetry, zone }) {
  const { fps, verticalRecoilDeg, syncOffsetMs } = telemetry

  // Per-zone derived metric — computed during render (useMemo), never in a useEffect.
  const regionalVariance = useMemo(() => calcZoneDelta(verticalRecoilDeg, zone), [verticalRecoilDeg, zone])
  const badgeState = getFpsBadge(fps)

  return (
    <aside className="hud" aria-label="Recoil telemetry HUD">
      <p className={`hud__badge hud__badge--${badgeState.toLowerCase()}`}>
        <strong>{badgeState}</strong>
        <span className="sr-only"> — {BADGE_LABEL[badgeState]}</span>
      </p>
      <dl className="hud__metrics">
        <div>
          <dt>fps</dt>
          <dd>{fps.toFixed(1)}</dd>
        </div>
        <div>
          <dt>recoil</dt>
          <dd>{verticalRecoilDeg.toFixed(1)}°</dd>
        </div>
        <div>
          <dt>Δ {zone}</dt>
          <dd>{formatSigned(regionalVariance, '°')}</dd>
        </div>
        <div>
          <dt>sync</dt>
          <dd>{formatSigned(syncOffsetMs, 'ms')}</dd>
        </div>
      </dl>
    </aside>
  )
}