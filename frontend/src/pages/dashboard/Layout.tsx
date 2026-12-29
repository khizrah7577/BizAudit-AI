import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { FileText, HelpCircle, History, LayoutDashboard, Menu, PlusCircle, Settings, X } from 'lucide-react'
import Logo from '../../components/Logo'

const ITEMS = [
  ['/dashboard', 'Overview', LayoutDashboard], ['/dashboard/new', 'New Audit', PlusCircle], ['/dashboard/history', 'Audit History', History],
  ['/dashboard/reports', 'Reports', FileText], ['/dashboard/settings', 'Settings', Settings], ['/dashboard/help', 'Help & Support', HelpCircle],
] as const

export default function DashboardLayout() {
  const [open, setOpen] = useState(false)
  return (
    <div className="aurora min-h-screen lg:flex">
      <aside className="border-b border-white/10 bg-panel/80 p-4 lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between"><Logo /><button className="p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>{open ? <X size={20} /> : <Menu size={20} />}</button></div>
        <nav className={`mt-4 flex-col gap-1 lg:flex ${open ? 'flex' : 'hidden'}`}>
          {ITEMS.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/dashboard'} onClick={() => setOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${isActive ? 'bg-violet-600/25 text-white' : 'text-slate-400 hover:bg-white/5'}`}>
              <Icon size={17} />{label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8"><div className="mx-auto max-w-5xl"><Outlet /></div></main>
    </div>
  )
}
