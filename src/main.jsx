import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

window.addEventListener('load', () => {
  try {
    sessionStorage.removeItem('dashprototype_preload_retried')
  } catch {
    // Ignore storage access errors.
  }
})

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  try {
    if (!sessionStorage.getItem('dashprototype_preload_retried')) {
      sessionStorage.setItem('dashprototype_preload_retried', '1')
      window.location.reload()
    }
  } catch {
    window.location.reload()
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
