import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import './styles.css'
import { setupNative } from './native'
import Site from './site/Site'
import JevModel from './site/JevModel'
import Label from './site/Label'
import CommitteeApp from './app/CommitteeApp'
import ResidentApp from './resident/ResidentApp'
import Report from './resident/Report'
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

function ScrollTop() { const { pathname } = useLocation(); useEffect(() => { window.scrollTo(0, 0) }, [pathname]); return null }
const native = Capacitor.isNativePlatform()

setupNative()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <ScrollTop />
      <Routes>
        <Route path="/" element={native ? <Navigate to="/home" replace /> : <Site />} />
        <Route path="/jev" element={<div className="site"><JevModel standalone /></div>} />
        <Route path="/t/:id" element={<Label />} />
        <Route path="/app/*" element={<CommitteeApp />} />
        <Route path="/home/*" element={<ResidentApp />} />
        <Route path="/r/:id/:month?" element={<Report />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  </StrictMode>,
)
