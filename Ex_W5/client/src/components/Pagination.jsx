// [LAB5][Ex 0.2] Page navigation — receives derived numbers from the parent, only dispatches
import { useAppDispatch } from '../context/AppProvider.jsx';

export function Pagination({ page, totalPages }) {
  const dispatch = useAppDispatch();
  const goTo = (p) => dispatch({ type: 'SET_PAGE', payload: p });
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav className="pagination" aria-label="Evidence pagination">
      <button type="button" className="btn" onClick={() => goTo(page - 1)} disabled={page <= 1}>Previous</button>
      <ol className="pagination__pages">
        {pages.map((p) => (
          <li key={p}>
            <button
              type="button"
              className="btn"
              aria-label={`Page ${p}`}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => goTo(p)}
            >
              {p}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn" onClick={() => goTo(page + 1)} disabled={page >= totalPages}>Next</button>
    </nav>
  );
}