import { useEffect, useId, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { ConsentDialog } from '../agent/ConsentDialog';
import { useWebMcpTools } from '../agent/useWebMcpTools';
import { AuthButton } from '../components/AuthButton';
import { RealtimeBadge } from '../components/RealtimeBadge';
import { useRealtime } from '../realtime/useRealtime';
import { usePulseState } from '../state/usePulse';
import styles from './Layout.module.css';

// `track` colours the active marker: civic green for Track A, club red for Track B.
const NAV = [
  { to: '/', label: 'Overview', end: true, track: 'neutral' },
  { to: '/tracker', label: 'Crisis tracker', end: false, track: 'club' },
  { to: '/reels', label: 'Handcam reels', end: false, track: 'civic' },
  { to: '/dossiers', label: 'Dossiers', end: false, track: 'civic' }
] as const;

function PulseMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="4" />
      <path d="M4 17h6l3-8 5 15 3-7h7" />
    </svg>
  );
}

function ActivityDrawer({ open, id, onClose }: { open: boolean; id: string; onClose: () => void }) {
  const { activity } = usePulseState();
  return (
    // `inert` while closed: the off-canvas panel can never trap keyboard focus.
    <aside id={id} className={styles.drawer} data-open={open} inert={!open} aria-label="Live activity">
      <div className={styles.drawerHeader}>
        <h2>Live activity</h2>
        <button type="button" onClick={onClose} className={styles.closeDrawer}>
          Close <span className="visually-hidden">live activity</span>
        </button>
      </div>
      {activity.length === 0 ? (
        <p className="hint">New posts, signatures and results appear here as they happen.</p>
      ) : (
        <ol className={styles.activity} aria-live="polite">
          {activity.map((item) => (
            <li key={item.id}>
              <span>{item.label}</span>
              <time dateTime={item.at}>{new Date(item.at).toLocaleTimeString()}</time>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

export function Layout() {
  useRealtime();
  const tools = useWebMcpTools();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerId = useId();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  // After a client-side navigation, move focus to <main> so screen-reader users hear the new page.
  // Not on the first load: there the skip link must stay the first Tab stop.
  const firstPath = useRef(location.pathname);
  useEffect(() => {
    if (location.pathname === firstPath.current) return;
    firstPath.current = '';
    mainRef.current?.focus();
  }, [location.pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  return (
    <div className={styles.shell}>
      <a className={styles.skip} href="#main">
        Skip to main content
      </a>
      <header className={`${styles.header} on-ink`}>
        <NavLink to="/" className={styles.brand ?? ''}>
          <PulseMark />
          S3T Pulse
        </NavLink>
        <nav aria-label="Primary">
          <ul className={styles.nav}>
            {NAV.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} data-track-nav={item.track} className={({ isActive }) => (isActive ? styles.active : undefined)}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.tools}>
          <RealtimeBadge />
          <button type="button" aria-expanded={drawerOpen} aria-controls={drawerId} onClick={() => setDrawerOpen((open) => !open)}>
            Activity
          </button>
          <AuthButton />
        </div>
      </header>
      <div className={styles.body}>
        <main id="main" ref={mainRef} tabIndex={-1} className={styles.main}>
          <Outlet />
        </main>
        <ActivityDrawer open={drawerOpen} id={drawerId} onClose={() => setDrawerOpen(false)} />
      </div>
      <footer className={styles.footer}>
        <p className={styles.footBrand}>S3T Pulse, the Lab 6 capstone for UIT S3T. Teams, people and dossiers are fictional.</p>
        <ul className={styles.footMeta}>
          <li>{tools.length > 0 ? `${tools.length} WebMCP tools registered` : 'WebMCP not available in this browser'}</li>
          <li>
            <a href="/llms.txt">Agent guide (llms.txt)</a>
          </li>
        </ul>
      </footer>
      <ConsentDialog />
    </div>
  );
}
