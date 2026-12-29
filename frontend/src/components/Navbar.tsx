import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Logo from './Logo'

const LINKS = [['What we check', '/#features'], ['How it works', '/#how'], ['Scoring', '/#scoring'], ['Pricing', '/#pricing']]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const links = LINKS.map(([label, to]) => <Link key={label} to={to} onClick={() => setOpen(false)} className="py-2 text-sm font-medium text-muted transition-colors hover:text-ink">{label}</Link>)
  return (
    <header className="sticky top-0 z-40 px-3 pt-3">
      <nav aria-label="Main" className="glass mx-auto max-w-6xl rounded-[1.6rem] px-4 py-2.5 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <div className="hidden items-center gap-8 lg:flex">{links}</div>
          <div className="flex items-center gap-1">
            <Link to="/login" className="hidden px-4 py-2 text-sm font-medium sm:block">Sign in</Link>
            <Link to="/dashboard/new" className="btn-primary hidden !px-5 !py-2.5 sm:inline-flex">New audit</Link>
            <button className="p-2.5 lg:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}>{open ? <X size={22} /> : <Menu size={22} />}</button>
          </div>
        </div>
        {open && <div className="mt-2 flex flex-col border-t border-line py-2 lg:hidden">{links}<Link to="/login" className="py-2 text-sm font-medium sm:hidden">Sign in</Link><Link to="/dashboard/new" className="btn-primary mt-2 sm:hidden">New audit</Link></div>}
      </nav>
    </header>
  )
}
