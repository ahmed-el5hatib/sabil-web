import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@core/src/renderer/src/styles.css'
import './web.css'
import App from './App'
import { installSabilApi } from './api'

installSabilApi()

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)

// The site works offline after the first visit, like the installed app.
if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => undefined)
  })
}
