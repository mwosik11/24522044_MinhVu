// [LAB5][Sprint 1] Evidence Dashboard Shell = Ex 0.1 (AppProvider/ThemeToggle) + Ex 0.2 (EvidenceGrid)
import { ThemeToggle } from './components/ThemeToggle.jsx';
import { TabNav } from './components/TabNav.jsx';
import { EvidenceGrid } from './components/EvidenceGrid.jsx';
import { useAppState } from './context/AppProvider.jsx';
import { ReelFeed } from './components/ReelFeed.jsx';

const TABS = [
  { id: 'evidence', label: 'Sprint 1 · Bằng chứng', Panel: EvidenceGrid },
  { id: 'reels', label: 'Sprint 2 · Reels', Panel: ReelFeed, flush: true },
];

export function App() {
  const { activeTab } = useAppState();
  const active = TABS.find((t) => t.id === activeTab) ?? TABS[0];
  const { Panel } = active;

  return (
    <>
      <a className="skip-link" href="#main">Bỏ qua tới nội dung chính</a>
      <header className="app-header">
        <h1>#JusticeForHimassTanVuu</h1>
        <p className="header-actions"><ThemeToggle /></p>
      </header>
      <TabNav tabs={TABS} activeTab={active.id} />
      <main id="main" className={active.flush ? 'app-main app-main--flush' : 'app-main'}>
        <Panel />
      </main>
    </>
  );
}