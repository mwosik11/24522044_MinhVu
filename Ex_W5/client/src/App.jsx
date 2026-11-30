// [LAB5][Sprint 1–3 + Ex 3.1/3.2] App shell hoàn chỉnh
// Sprint 1: Ex 0.1 + 0.2 | Sprint 2: Ex 1.1 + 1.2 | Sprint 3: Ex 2.1 + 2.2 + 3.1 + 3.2
import { ThemeToggle } from './components/ThemeToggle.jsx';
import { TabNav } from './components/TabNav.jsx';
import { EvidenceGrid } from './components/EvidenceGrid.jsx';
import { ReelFeed } from './components/ReelFeed.jsx';
import { ChatWorkspace } from './components/ChatWorkspace.jsx';
import { AuthButton } from './components/AuthButton.jsx';
import { AgentStatus } from './components/AgentStatus.jsx';
import { ConsentDialog } from './components/ConsentDialog.jsx';
import { useAppState } from './context/AppProvider.jsx';
import { useAuthSync } from './hooks/useAuthSync.js';
import { useEvidenceMcp } from './hooks/useEvidenceMcp.js';
import { useWebMcpChatTools } from './hooks/useWebMcpChatTools.js';

const TABS = [
  { id: 'evidence', label: 'Sprint 1 · Bằng chứng', Panel: EvidenceGrid },
  { id: 'reels', label: 'Sprint 2 · Reels', Panel: ReelFeed, flush: true },
  { id: 'chat', label: 'Sprint 3 · Chat', Panel: ChatWorkspace, flush: true },
];

export function App() {
  const { activeTab } = useAppState();
  useAuthSync();
  useEvidenceMcp();
  useWebMcpChatTools();

  const active = TABS.find((t) => t.id === activeTab) ?? TABS[0];
  const { Panel } = active;

  return (
    <>
      <a className="skip-link" href="#main">Bỏ qua tới nội dung chính</a>
      <header className="app-header">
        <h1>#JusticeForHimassTanVuu</h1>
        <p className="header-actions">
          <AuthButton />
          <ThemeToggle />
        </p>
      </header>
      <TabNav tabs={TABS} activeTab={active.id} />
      <main id="main" className={active.flush ? 'app-main app-main--flush' : 'app-main'}>
        <Panel />
      </main>
      <footer className="app-footer"><AgentStatus /></footer>
      <ConsentDialog />
    </>
  );
}