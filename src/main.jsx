import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Google Analytics (opcional): define VITE_GA_ID en .env.local
const gaId = import.meta.env.VITE_GA_ID
if (gaId) {
  const s = document.createElement('script')
  s.async = true
  s.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`
  document.head.append(s)
  window.dataLayer = window.dataLayer || []
  window.gtag = function () { window.dataLayer.push(arguments) }
  window.gtag('js', new Date())
  window.gtag('config', gaId)
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
