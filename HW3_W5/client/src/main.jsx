import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { installDevShimIfRequested } from './agent/devShim.js'
import { AppProvider } from './context/AppProvider.jsx'
import App from './App.jsx'
import './styles/global.css'
import './styles/ChatWorkspace.css'

// Dev only (?webmcp=shim): lets you call the agent tool from the console in any browser.
installDevShimIfRequested()

const rootEl = document.getElementById('root')
if (!rootEl) throw new Error('Missing #root mount container')

createRoot(rootEl).render(
  <StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>,
)