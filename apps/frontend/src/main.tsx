import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const savedAccent = localStorage.getItem('mfg-accent-color') || 'amber';
document.documentElement.setAttribute('data-accent', savedAccent);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
