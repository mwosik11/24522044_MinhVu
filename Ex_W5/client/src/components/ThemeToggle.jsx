// [LAB5][Ex 0.1] ThemeToggle: reads AppDispatchContext only + memo → never re-renders when data/page changes
// Legacy fixes: class= → className, inverted toggle, side effect inside reducer
import { memo } from 'react';
import { SunMoon } from 'lucide-react';
import { useAppDispatch } from '../context/AppProvider.jsx';

export const ThemeToggle = memo(function ThemeToggle() {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label="Toggle light/dark theme"
      onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
    >
      <SunMoon aria-hidden="true" size={20} />
    </button>
  );
});