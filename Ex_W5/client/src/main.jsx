// [LAB5][Setup] Entry — React 19 createRoot + StrictMode
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import './styles/global.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Missing #root mount container');

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>,
);