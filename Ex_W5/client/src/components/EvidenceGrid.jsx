// [LAB5][Ex 0.2] Zero-effect derived pagination — sửa legacy React 8:
// useState("") cho mảng, useEffect thứ hai để slice, key bằng index
import { useMemo } from 'react';
import { useAppState } from '../context/AppProvider.jsx';
import { EvidenceCard } from './EvidenceCard.jsx';
import { FilterBar } from './FilterBar.jsx';
import { Pagination } from './Pagination.jsx';
import './EvidenceGrid.css';

export function EvidenceGrid() {
  const { evidenceList, filterTag, currentPage, pageSize } = useAppState();

  const filtered = useMemo(
    () => evidenceList.filter((clip) => !filterTag || clip.tag === filterTag),
    [evidenceList, filterTag],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(currentPage, totalPages);
  const visibleItems = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  return (
    <section className="evidence" aria-labelledby="evidence-title">
      <h2 id="evidence-title">Kho bằng chứng handcam</h2>
      <FilterBar value={filterTag} />
      <p role="status" aria-live="polite">
        Hiển thị {visibleItems.length}/{filtered.length} clip — trang {page}/{totalPages}
      </p>
      <ul className="evidence-grid">
        {visibleItems.map((clip) => (
          <li key={clip._id}><EvidenceCard clip={clip} /></li>
        ))}
      </ul>
      <Pagination page={page} totalPages={totalPages} />
    </section>
  );
}