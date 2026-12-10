import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles/global.css'
import './styles/ChatWorkspace.css'
import { AppProvider } from './context/AppProvider.jsx'

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('Missing #root mount container')

createRoot(rootEl).render(
  <StrictMode>
    <AppProvider><App /></AppProvider>
  </StrictMode>,
)