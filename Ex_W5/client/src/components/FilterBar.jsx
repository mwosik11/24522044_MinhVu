// [LAB5][Ex 0.2] Player filter — dispatches SET_FILTER (the reducer resets page to 1)
import { useAppDispatch } from '../context/AppProvider.jsx';

const TAGS = [
  { value: '', label: 'All' },
  { value: 'Himass', label: 'Himass' },
  { value: 'TanVuu', label: 'TanVuu' },
];

export function FilterBar({ value }) {
  const dispatch = useAppDispatch();
  return (
    <ul className="filter-bar" aria-label="Filter by player">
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