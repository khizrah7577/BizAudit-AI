import { useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Legal from './pages/Legal'
import DashboardLayout from './pages/dashboard/Layout'
import Overview from './pages/dashboard/Overview'
import NewAudit from './pages/dashboard/NewAudit'
import History from './pages/dashboard/History'
import AuditResult from './pages/dashboard/AuditResult'
import { Help, Settings } from './pages/dashboard/Support'

export default function App() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/privacy" element={<Legal kind="privacy" />} />
      <Route path="/terms" element={<Legal kind="terms" />} />
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<Overview />} />
        <Route path="new" element={<NewAudit />} />
        <Route path="history" element={<History />} />
        <Route path="reports" element={<History reportsOnly />} />
        <Route path="audits/:id" element={<AuditResult />} />
        <Route path="settings" element={<Settings />} />
        <Route path="help" element={<Help />} />
      </Route>
      <Route path="*" element={<main className="grid min-h-screen place-items-center text-center"><div><h1 className="text-3xl">Page not found</h1><Link className="btn-primary mt-6" to="/">Go home</Link></div></main>} />
    </Routes>
  )
}
