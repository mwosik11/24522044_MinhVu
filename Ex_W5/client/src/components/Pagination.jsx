// [LAB5][Ex 0.2] Điều hướng trang — chỉ nhận số liệu đã derive từ cha, chỉ dispatch
import { useAppDispatch } from '../context/AppProvider.jsx';

export function Pagination({ page, totalPages }) {
  const dispatch = useAppDispatch();
  const goTo = (p) => dispatch({ type: 'SET_PAGE', payload: p });
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav className="pagination" aria-label="Phân trang bằng chứng">
      <button type="button" className="btn" onClick={() => goTo(page - 1)} disabled={page <= 1}>Trước</button>
      <ol className="pagination__pages">
        {pages.map((p) => (
          <li key={p}>
            <button
              type="button"
              className="btn"
              aria-label={`Trang ${p}`}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => goTo(p)}
            >
              {p}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn" onClick={() => goTo(page + 1)} disabled={page >= totalPages}>Sau</button>
    </nav>
  );
}