// [LAB5][Setup + Ex 0.1] Entry — React 19 createRoot + StrictMode, App wrapped in AppProvider (Split Context)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider } from './context/AppProvider.jsx';
import { App } from './App.jsx';
import { installWebMcpMock } from './dev/webmcpMock.js';
import './styles/global.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root mount container');

// Dev-only WebMCP mock, enabled with ?mock-webmcp (never active in production builds)
if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('mock-webmcp')) {
  installWebMcpMock();
}

createRoot(rootEl).render(
  <StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>,
);