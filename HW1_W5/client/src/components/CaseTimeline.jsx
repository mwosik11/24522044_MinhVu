import { useCaseTimeline } from '../hooks/useCaseTimeline.js'

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function CaseTimeline() {
  const { status, events, error } = useCaseTimeline()

  return (
    // <details> is collapsible → on mobile it does not push the feed far down the page
    <details className="timeline">
      <summary>
        <h2>Case timeline{status === 'SUCCESS' ? ` (${events.length} events)` : ''}</h2>
      </summary>

      {status === 'LOADING' && <p aria-busy="true">Loading timeline…</p>}
      {status === 'ERROR' && <p role="alert">Could not load the timeline: {error}</p>}

      {status === 'SUCCESS' && (
        <ol className="timeline__list">
          {events.map((evt) => (
            <li key={evt.id} className="timeline__item">
              <time dateTime={evt.date}>
                {evt.approx ? '≈ ' : ''}
                {dateFmt.format(new Date(`${evt.date}T00:00:00+07:00`))}
              </time>
              <h3>{evt.title}</h3>
              <p>{evt.summary}</p>
              <p className="timeline__sources">
                Sources:{' '}
                {evt.sources.map((src, i) => (
                  <span key={src}>
                    {i > 0 && ', '}
                    <a href={src} target="_blank" rel="noopener noreferrer">
                      {hostOf(src)}
                    </a>
                  </span>
                ))}
              </p>
            </li>
          ))}
        </ol>
      )}

      <p className="timeline__note">
        Note: the fps / recoil numbers on the clips are <strong>simulated data</strong> for this lab. KRAFTON&apos;s
        finding concerned the use of external information (stream-sniping), not recoil.
      </p>
    </details>
  )
}