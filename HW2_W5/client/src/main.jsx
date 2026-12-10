import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { installDevShimIfRequested } from './agent/devShim.js'
import { AppProvider } from './context/AppProvider.jsx'
import App from './App.jsx'
import './styles/global.css'

// Must run before React mounts so the tools register against the shim.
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