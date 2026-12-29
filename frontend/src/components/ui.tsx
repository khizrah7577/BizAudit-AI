import { motion } from 'framer-motion'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Issue, Priority } from '../lib/types'

const color = (s: number) => (s >= 90 ? '#34d399' : s >= 50 ? '#fbbf24' : '#fb7185')

export function ScoreCard({ label, score, note }: { label: string; score: number | null | undefined; note?: string }) {
  const known = typeof score === 'number'
  return (
    <div className="glass flex items-center gap-4 p-5">
      <svg viewBox="0 0 36 36" className="h-16 w-16 shrink-0 -rotate-90" role="img" aria-label={`${label}: ${known ? score : 'unavailable'}`}>
        <circle cx="18" cy="18" r="15.9" fill="none" stroke="#ffffff18" strokeWidth="3" />
        {known && <motion.circle cx="18" cy="18" r="15.9" fill="none" stroke={color(score)} strokeWidth="3" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: score / 100 }} transition={{ duration: 0.9 }} />}
      </svg>
      <div><p className="font-display text-2xl text-white">{known ? score : '—'}</p><p className="text-sm">{label}</p>{(note || !known) && <p className="text-xs text-slate-500">{known ? note : 'Unavailable'}</p>}</div>
    </div>
  )
}

const BADGE: Record<Priority, string> = { Critical: 'bg-rose-500/20 text-rose-300', High: 'bg-orange-500/20 text-orange-300', Medium: 'bg-amber-500/20 text-amber-200', Low: 'bg-sky-500/20 text-sky-200' }
export const Badge = ({ priority }: { priority: Priority }) => <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${BADGE[priority]}`}>{priority}</span>

export function IssueCard({ issue }: { issue: Issue }) {
  return (
    <article className="glass p-5">
      <div className="flex items-start justify-between gap-3"><h3 className="text-base">{issue.title}</h3><Badge priority={issue.priority} /></div>
      <p className="mt-2 break-words text-sm">{issue.description}</p>
      <p className="mt-2 text-sm text-slate-400"><b className="text-slate-300">Why it matters:</b> {issue.why_it_matters}</p>
      <p className="mt-1 break-words text-sm text-slate-400"><b className="text-slate-300">Solution:</b> {issue.solution}</p>
    </article>
  )
}

export const Loading = ({ text = 'Loading…' }: { text?: string }) => <div role="status" className="glass flex items-center justify-center gap-3 p-10"><Loader2 className="animate-spin text-cyanx" />{text}</div>

export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="glass border-rose-500/30 p-8 text-center"><AlertTriangle className="mx-auto mb-3 text-rose-400" /><p>{message}</p>{onRetry && <button className="btn-ghost mt-4" onClick={onRetry}>Try again</button>}</div>
)

export const Empty = ({ text }: { text: string }) => (
  <div className="glass p-10 text-center"><p className="mb-4 text-slate-400">{text}</p><Link to="/dashboard/new" className="btn-primary">Run an audit</Link></div>
)
