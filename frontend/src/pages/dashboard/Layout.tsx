import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { ArrowLeftRight, FileText, HelpCircle, History, LayoutDashboard, Menu, Plus, Settings, X } from 'lucide-react'
import Logo from '../../components/Logo'

const ITEMS = [
  ['/dashboard', 'Overview', LayoutDashboard], ['/dashboard/history', 'Audit history', History], ['/dashboard/compare', 'Compare', ArrowLeftRight], ['/dashboard/reports', 'Reports', FileText],
  ['/dashboard/settings', 'Settings', Settings], ['/dashboard/help', 'Help', HelpCircle],
] as const

export default function DashboardLayout() {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  return (
    <div className="wash min-h-screen p-3 lg:flex lg:gap-4">
      <aside className="glass rounded-pin p-4 lg:sticky lg:top-3 lg:flex lg:h-[calc(100vh-1.5rem)] lg:w-60 lg:shrink-0 lg:flex-col">
        <div className="flex items-center justify-between lg:px-2 lg:pt-1"><Logo /><button className="p-2.5 lg:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>{open ? <X size={22} /> : <Menu size={22} />}</button></div>
        <nav aria-label="Dashboard" className={`mt-4 flex-1 flex-col gap-1 lg:mt-7 lg:flex ${open ? 'flex' : 'hidden'}`}>
          <NavLink to="/dashboard/new" onClick={close} className="btn-primary mb-3"><Plus size={17} />New audit</NavLink>
          {ITEMS.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/dashboard'} onClick={close}
              className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-colors ${isActive ? 'bg-lavender text-ink' : 'text-muted hover:bg-white/70 hover:text-ink'}`}>
              <Icon size={18} />{label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-1 py-7 sm:px-6"><div className="mx-auto max-w-[84rem]"><Outlet /></div></main>
    </div>
  )
}
