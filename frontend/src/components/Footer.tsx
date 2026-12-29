import { Link } from 'react-router-dom'

// Replace these two placeholders with your own details.
const GITHUB_URL = 'https://github.com/YOUR-USERNAME/BizAudit-AI'
const CONTACT_EMAIL = 'you@example.com'

export default function Footer() {
  const col = 'flex flex-col gap-2 text-sm text-slate-400'
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className={col}><h3 className="text-base">About BizAudit AI</h3><p>Website audits that turn technical findings into clear next steps.</p></div>
        <div className={col}><h3 className="text-base">Services</h3><Link to="/dashboard/new">Website audit</Link><Link to="/dashboard/reports">PDF reports</Link></div>
        <div className={col}><h3 className="text-base">Features</h3><Link to="/#features">All features</Link><Link to="/#how">How it works</Link></div>
        <div className={col}><h3 className="text-base">Contact</h3><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a><a href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub</a><Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms and Conditions</Link></div>
      </div>
    </footer>
  )
}
