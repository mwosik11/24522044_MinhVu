// Pure-CSS marquee (replaces the dead react-ticker). The text is rendered twice so translate3d(-50%) loops seamlessly.
// aria-hidden because the same data is already exposed in the HUD (<dl>) — avoids duplicate screen-reader output.
export function TelemetryTicker({ reel }) {
  const text = [
    `fps ${reel.fps.toFixed(1)}`,
    `verticalRecoil ${reel.verticalRecoilDeg.toFixed(1)}°`,
    `syncOffset ${reel.syncOffsetMs}ms`,
    `zone ${reel.zone}`,
    reel.tournament,
    reel.isSimulated ? 'SIMULATED DATA' : 'VERIFIED',
  ].join('  •  ')

  return (
    <p className="ticker" aria-hidden="true">
      <span className="ticker__track">
        <span>{text}</span>
        <span>{text}</span>
      </span>
    </p>
  )
}