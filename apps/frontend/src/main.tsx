import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { normalizeAccentColor } from './constants/accent'

const savedAccent = normalizeAccentColor(localStorage.getItem('mfg-accent-color'));
document.documentElement.setAttribute('data-accent', savedAccent);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
