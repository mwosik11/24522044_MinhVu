// [LAB5][Setup + Ex 0.1] Entry — bọc App trong AppProvider (Split Context)
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider } from './context/AppProvider.jsx';
import { App } from './App.jsx';
import './styles/global.css';
import { installWebMcpMock } from './dev/webmcpMock.js';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root mount container');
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