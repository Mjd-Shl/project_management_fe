import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { StyledEngineProvider } from '@mui/material/styles'
import GlobalStyles from '@mui/material/GlobalStyles'
import App from './App'
import './styles/global.css'

async function start() {
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true') {
    const { worker } = await import('./apis/mocks/browser')
    await worker.start()
  }
  createRoot(document.getElementById('app')!).render(
    <StrictMode>
      <StyledEngineProvider enableCssLayer>
        <GlobalStyles styles="@layer theme, base, mui, components, utilities;" />
        <App />
      </StyledEngineProvider>
    </StrictMode>,
  )
}
void start().catch(error => {
  console.error('Application startup failed', error)
  document.getElementById('app')!.textContent = 'Could not start the application. Check the browser console.'
})
