import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AuthPage from './AuthPage.jsx'

const route = window.location.pathname.replace(/\/+$/, '')
const authMode = route === '/signin' ? 'signin' : route === '/signup' ? 'signup' : null
const page = authMode
  ? <AuthPage mode={authMode} />
  : <App />

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {page}
  </StrictMode>,
)
