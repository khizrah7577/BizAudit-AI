import { Link } from 'react-router-dom'
import Logo from './Logo'

const GITHUB_URL = 'https://github.com/khizrah7577'
const GROUPS = [
  ['Product', [['New audit', '/dashboard/new'], ['Your audits', '/dashboard/history'], ['Reports', '/dashboard/reports']]],
  ['Learn', [['What we check', '/#features'], ['Scoring', '/#scoring'], ['Help', '/dashboard/help']]],
  ['Legal', [['Privacy', '/privacy'], ['Terms', '/terms']]],
] as const

export default function Footer() {
  return (
    <footer className="px-3 pb-3">
      <div className="mx-auto max-w-6xl rounded-[2.25rem] bg-lavender px-6 py-12 sm:px-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_2fr]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm text-ink/75">Website audits that turn technical findings into a clear list of what to fix.</p>
            <a className="mt-5 inline-block text-sm font-semibold underline decoration-ink/30 underline-offset-4 hover:decoration-ink" href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub</a>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {GROUPS.map(([title, links]) => (
              <div key={title}><h3 className="mb-3 text-sm">{title}</h3><ul className="space-y-2 text-sm text-ink/75">{links.map(([label, to]) => <li key={to}><Link className="hover:text-ink hover:underline" to={to}>{label}</Link></li>)}</ul></div>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
