import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import './styles.css'
import Site from './site/Site'
import Label from './site/Label'
import CommitteeApp from './app/CommitteeApp'
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

function ScrollTop() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0) }, [pathname]); return null }
const native = Capacitor.isNativePlatform()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <ScrollTop />
      <Routes>
        <Route path="/" element={native ? <Navigate to="/app" replace /> : <Site />} />
        <Route path="/t/:id" element={<Label />} />
        <Route path="/app/*" element={<CommitteeApp />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  </StrictMode>,
)
