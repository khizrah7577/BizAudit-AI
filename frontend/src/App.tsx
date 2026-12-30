import { lazy, Suspense, useEffect } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Legal from './pages/Legal'
import { Loading } from './components/ui'

const DashboardLayout = lazy(() => import('./pages/dashboard/Layout'))
const Overview = lazy(() => import('./pages/dashboard/Overview'))
const NewAudit = lazy(() => import('./pages/dashboard/NewAudit'))
const History = lazy(() => import('./pages/dashboard/History'))
const Compare = lazy(() => import('./pages/dashboard/Compare'))
const AuditResult = lazy(() => import('./pages/dashboard/AuditResult'))
const Settings = lazy(() => import('./pages/dashboard/Support').then((m) => ({ default: m.Settings })))
const Help = lazy(() => import('./pages/dashboard/Support').then((m) => ({ default: m.Help })))

export default function App() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <Suspense fallback={<div className="wash min-h-screen p-6"><Loading /></div>}>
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
        <Route path="compare" element={<Compare />} />
        <Route path="audits/:id" element={<AuditResult />} />
        <Route path="settings" element={<Settings />} />
        <Route path="help" element={<Help />} />
      </Route>
      <Route path="*" element={<main className="wash grid min-h-screen place-items-center text-center"><div><h1 className="text-5xl">Page not found</h1><Link className="btn-primary mt-6" to="/">Go home</Link></div></main>} />
    </Routes>
    </Suspense>
  )
}
