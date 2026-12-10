import { formatDate, hostOf } from '../utils/format.js'

// Ban-log dates have day precision, so anything under 24 h apart is reported as "same day".
function describeOffset(hours) {
  if (Math.abs(hours) < 24) return 'same day'
  const days = Math.round(Math.abs(hours) / 24)
  const label = `${days} day${days === 1 ? '' : 's'}`
  return hours > 0 ? `${label} after clip` : `${label} before clip`
}

export function BanComparisonPanel({ comparison }) {
  const { footage, clipPredatesBan, daysBetweenClipAndBan, banIssuedAt, events, caveats } = comparison

  return (
    <section className="panel" aria-labelledby="ban-heading">
      <h2 id="ban-heading">Ban log vs handcam clip</h2>

      <p className="lead">
        {clipPredatesBan
          ? `The clip was recorded ${daysBetweenClipAndBan} days before the ban (${formatDate(banIssuedAt)}).`
          : 'The clip was recorded after the ban was issued.'}{' '}
        Footage quality: <strong>{footage.quality === 'USABLE_60FPS' ? 'usable 60fps' : 'degraded'}</strong> (
        {footage.pctFramesWithin60fpsTolerance}% of samples within 60fps ±1%).
      </p>

      <table className="ban-table">
        <caption className="sr-only">Official ban-log milestones relative to the clip</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Milestone</th>
            <th scope="col">Relative to clip</th>
          </tr>
        </thead>
        <tbody>
          {events.map((evt) => (
            <tr key={evt.id} className={evt.kind === 'ban-issued' ? 'ban-table__ban' : undefined}>
              <td>
                <time dateTime={evt.at}>
                  {evt.precision === 'approx-day' ? '≈ ' : ''}
                  {formatDate(evt.at)}
                </time>
              </td>
              <td>
                {evt.title}{' '}
                {evt.sources.map((src) => (
                  <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="source-link">
                    [{hostOf(src)}]
                  </a>
                ))}
              </td>
              <td>{describeOffset(evt.hoursAfterClip)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="caveats" aria-label="Caveats">
        {caveats.map((caveat) => (
          <li key={caveat}>{caveat}</li>
        ))}
      </ul>
    </section>
  )
}