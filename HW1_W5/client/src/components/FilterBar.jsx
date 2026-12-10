import { useId } from 'react'
import { ALL, PLAYERS, STAGES } from '../constants.js'
import { useAppDispatch, useAppState } from '../context/useApp.js'
import { selectVisibleReels } from '../context/selectors.js'

export function FilterBar() {
  const stageId = useId()
  const { filters, feed } = useAppState()
  const dispatch = useAppDispatch()

  // Derived: count the visible clips right in the render pass
  const visibleCount = selectVisibleReels(feed.items, filters).length
  const setFilter = (key, value) => dispatch({ type: 'FILTER_CHANGED', key, value })

  return (
    <form className="filter-bar" role="search" aria-label="Filter evidence clips" onSubmit={(e) => e.preventDefault()}>
      <fieldset className="filter-bar__group">
        <legend>Player</legend>
        {[ALL, ...PLAYERS].map((player) => (
          <button
            key={player}
            type="button"
            className="chip"
            aria-pressed={filters.player === player}
            onClick={() => setFilter('player', player)}
          >
            {player === ALL ? 'All' : player}
          </button>
        ))}
      </fieldset>

      <p className="filter-bar__field">
        <label htmlFor={stageId}>Match day</label>
        <select id={stageId} value={filters.stage} onChange={(e) => setFilter('stage', e.target.value)}>
          <option value={ALL}>All</option>
          {STAGES.map((stage) => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          ))}
        </select>
      </p>

      <button type="button" className="btn btn--ghost" onClick={() => dispatch({ type: 'FILTERS_RESET' })}>
        Clear filters
      </button>

      <output className="filter-bar__count" role="status" aria-live="polite">
        {/* Always render text so the line keeps its height → no layout shift (CLS) when data arrives */}
        {feed.status === 'SUCCESS'
          ? `Showing ${visibleCount}/${feed.items.length} clips`
          : feed.status === 'ERROR'
            ? 'Clips unavailable'
            : 'Loading clips…'}
      </output>
    </form>
  )
}