import { useAppDispatch } from '../context/useApp.js'

// Uses ONLY the dispatch context → never re-renders when the feed or filters change
// (verify with React DevTools Profiler: "Highlight updates when components render").
export function ThemeToggle() {
  const dispatch = useAppDispatch()
  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      aria-label="Toggle light / dark theme"
      onClick={() => dispatch({ type: 'THEME_TOGGLED' })}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
      </svg>
    </button>
  )
}