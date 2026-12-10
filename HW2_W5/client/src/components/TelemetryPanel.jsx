import { formatSigned } from '../utils/format.js'
import { Sparkline } from './Sparkline.jsx'

export function TelemetryPanel({ telemetry }) {
  const { reel, summary, samples } = telemetry
  const { fps, recoil, desync } = summary

  return (
    <section className="panel" aria-labelledby="telemetry-heading">
      <header className="panel__header">
        <h2 id="telemetry-heading">Telemetry · {reel.title}</h2>
        <p className={`badge badge--${fps.badge.toLowerCase()}`}>{fps.badge}</p>
      </header>

      <Sparkline
        values={samples.map((s) => s.fps)}
        min={40}
        max={61}
        threshold={59.4}
        label={`FPS over ${summary.sampleCount} seconds, mean ${fps.mean}, ${fps.pctWithinTolerance}% within 60fps ±1%`}
      />

      <div className="metrics">
        <dl>
          <dt>Mean fps</dt>
          <dd>{fps.mean}</dd>
          <dt>Min fps</dt>
          <dd>{fps.min}</dd>
          <dt>Within 60 ±1%</dt>
          <dd>{fps.pctWithinTolerance}%</dd>
        </dl>
        <dl>
          <dt>Mean recoil</dt>
          <dd>{recoil.meanDeg}°</dd>
          <dt>Δ vs {recoil.zone} baseline</dt>
          <dd>{formatSigned(recoil.deltaVsBaselineDeg, '°')}</dd>
          <dt>Max recoil</dt>
          <dd>{recoil.maxDeg}°</dd>
        </dl>
        <dl>
          <dt>Mean |desync|</dt>
          <dd>{desync.meanAbsMs} ms</dd>
          <dt>Max |desync|</dt>
          <dd>{desync.maxAbsMs} ms</dd>
          <dt>Samples &gt; 1 frame</dt>
          <dd>{desync.samplesOverOneFrame}</dd>
        </dl>
      </div>

      {reel.isSimulated && <p className="note">Simulated lab data — not real match telemetry.</p>}
    </section>
  )
}