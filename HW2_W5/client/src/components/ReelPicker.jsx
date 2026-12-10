import { useAppDispatch, useAppState } from '../context/useApp.js'
import { formatDateTime } from '../utils/format.js'

export function ReelPicker() {
  const { reels, selectedReelId } = useAppState()
  const dispatch = useAppDispatch()

  return (
    <nav className="panel reel-picker" aria-labelledby="reel-picker-heading">
      <h2 id="reel-picker-heading">Evidence reels</h2>

      {reels.status === 'LOADING' && <p aria-busy="true">Loading reels…</p>}
      {reels.status === 'ERROR' && <p role="alert">Could not load reels: {reels.error}</p>}

      <ul className="reel-picker__list">
        {reels.items.map((reel) => (
          <li key={reel._id}>
            <button
              type="button"
              className="reel-picker__item"
              aria-pressed={reel._id === selectedReelId}
              onClick={() => dispatch({ type: 'REEL_SELECTED', reelId: reel._id })}
            >
              <strong>{reel.title}</strong>
              <span>
                #{reel.player} · {reel.stage} · {reel.zone}
              </span>
              <time dateTime={reel.recordedAt}>{formatDateTime(reel.recordedAt)}</time>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}