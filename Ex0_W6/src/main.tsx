import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// React 19 removed ReactDOM.render — createRoot is the only mounting API
const container = document.getElementById('root')
if (!container) throw new Error('Root container #root is missing in index.html')

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)