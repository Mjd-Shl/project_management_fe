import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/space-grotesk/400.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/600.css'
import '@fontsource/space-grotesk/700.css'

import './index.css'
import './style.css'
import App from './App'

async function start() {
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true') {
    const { worker } = await import('./apis/mocks/browser')
    await worker.start()
  }
  createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>)
}
void start().catch(error => {
  console.error('Application startup failed', error)
  document.getElementById('app')!.textContent = 'Could not start the application. Check the browser console.'
})
