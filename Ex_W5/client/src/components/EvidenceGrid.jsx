// [LAB5][Ex 0.2] Zero-effect derived pagination — fixes legacy React 8:
// useState("") for an array, a second useEffect for slicing, index keys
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
      <h2 id="evidence-title">Handcam evidence archive</h2>
      <FilterBar value={filterTag} />
      <p role="status" aria-live="polite">
        Showing {visibleItems.length}/{filtered.length} clips — page {page}/{totalPages}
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