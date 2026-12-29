import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Logo from './Logo'

const LINKS = [['Home', '/'], ['Features', '/#features'], ['How It Works', '/#how'], ['Pricing', '/#pricing'], ['About', '/#about']]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const links = LINKS.map(([label, to]) => <Link key={label} to={to} onClick={() => setOpen(false)} className="py-2 text-sm text-slate-300 hover:text-white">{label}</Link>)
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink/70 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Logo />
        <div className="hidden items-center gap-7 lg:flex">{links}</div>
        <div className="flex items-center gap-2">
          <Link to="/login" className="hidden px-3 text-sm sm:block">Login</Link>
          <Link to="/dashboard/new" className="btn-primary !py-2">Get Started</Link>
          <button className="p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>{open ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </nav>
      {open && <div className="flex flex-col border-t border-white/10 px-4 py-2 lg:hidden">{links}<Link to="/login" className="py-2 text-sm" onClick={() => setOpen(false)}>Login</Link></div>}
    </header>
  )
}
