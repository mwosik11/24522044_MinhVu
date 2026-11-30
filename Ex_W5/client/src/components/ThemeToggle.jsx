// [LAB5][Ex 0.1] ThemeToggle: chỉ đọc AppDispatchContext + memo → không re-render khi data/page đổi
// Sửa legacy: class= → className, toggle bị đảo, side-effect trong reducer
import { memo } from 'react';
import { SunMoon } from 'lucide-react';
import { useAppDispatch } from '../context/AppProvider.jsx';

export const ThemeToggle = memo(function ThemeToggle() {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label="Đổi giao diện sáng/tối"
      onClick={() => dispatch({ type: 'TOGGLE_THEME' })}
    >
      <SunMoon aria-hidden="true" size={20} />
    </button>
  );
});