import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@core/src/renderer/src/styles.css'
import './web.css'
import App from './App'
import { installSabilApi } from './api'
import { installQcfFontFallback } from './qcf-font-cdn'

installSabilApi()
installQcfFontFallback()

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
