// [LAB5][Ex 0.2] Bộ lọc theo người chơi — dispatch SET_FILTER (reducer tự reset page = 1)
import { useAppDispatch } from '../context/AppProvider.jsx';

const TAGS = [
  { value: '', label: 'Tất cả' },
  { value: 'Himass', label: 'Himass' },
  { value: 'TanVuu', label: 'TanVuu' },
];

export function FilterBar({ value }) {
  const dispatch = useAppDispatch();
  return (
    <ul className="filter-bar" aria-label="Lọc theo người chơi">
      {TAGS.map((tag) => (
        <li key={tag.value || 'all'}>
          <button
            type="button"
            className="btn"
            aria-pressed={value === tag.value}
            onClick={() => dispatch({ type: 'SET_FILTER', payload: tag.value })}
          >
            {tag.label}
          </button>
        </li>
      ))}
    </ul>
  );
}