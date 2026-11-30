// [LAB5][Sprint 1] Sprint tab bar — dispatches SET_TAB only
import { useAppDispatch } from '../context/AppProvider.jsx';

export function TabNav({ tabs, activeTab }) {
  const dispatch = useAppDispatch();
  return (
    <nav className="tabs" aria-label="Lab 5 sprints">
      <ul>
        {tabs.map((tab) => (
          <li key={tab.id}>
            <button
              type="button"
              className="tab"
              aria-current={tab.id === activeTab ? 'page' : undefined}
              onClick={() => dispatch({ type: 'SET_TAB', payload: tab.id })}
            >
              {tab.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}