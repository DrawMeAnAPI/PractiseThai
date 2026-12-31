import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { browserStore } from './storage/browserStore'
import { App } from './ui/App'
import './ui/styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={browserStore()} />
  </StrictMode>,
)
