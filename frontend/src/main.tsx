import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import App from './App'
import { apiBase } from './lib/api'
import './index.css'

// Off unless switched on: measures how fast this website itself feels to its visitors.
if (import.meta.env.VITE_MONITOR_VISITS === 'true') {
  const script = document.createElement('script')
  script.src = '/vitals.js'
  if (apiBase) script.dataset.api = apiBase
  document.head.append(script)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </BrowserRouter>
  </StrictMode>,
)
