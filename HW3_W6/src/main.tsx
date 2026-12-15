import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { createFeed, pollInterval } from './feed/createFeed';
import { initObservability, reportDataError, reportError } from './lib/observability';
import './index.css';

void initObservability(import.meta.env);

const feed = createFeed({
  search: window.location.search,
  baseUrl: import.meta.env.BASE_URL,
  pollMs: import.meta.env.VITE_FEED_POLL_MS,
  onDataError: reportDataError,
});

const container = document.getElementById('root');
if (!container) throw new Error('#root is missing from index.html');

createRoot(container, {
  // React 19 root hooks. onCaughtError is deliberately absent: AppErrorBoundary already
  // reports what it catches, a second handler would send every error twice.
  onUncaughtError: (error, info) => reportError(error, info.componentStack),
  onRecoverableError: (error, info) => reportError(error, info.componentStack),
}).render(
  <StrictMode>
    <AppErrorBoundary>
      <App feed={feed} pollSeconds={Math.round(pollInterval(import.meta.env.VITE_FEED_POLL_MS) / 1000)} />
    </AppErrorBoundary>
  </StrictMode>,
);