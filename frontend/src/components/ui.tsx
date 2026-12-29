import { animate, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Issue, Priority } from '../lib/types'

export const scoreColor = (s: number) => (s >= 90 ? '#3d9470' : s >= 75 ? '#74ad6b' : s >= 50 ? '#d9942b' : '#d0505f')

function Count({ to }: { to: number }) {
  const still = useReducedMotion()
  const [n, setN] = useState(still ? to : 0)
  useEffect(() => {
    if (still) return setN(to)
    const run = animate(0, to, { duration: 0.9, ease: 'easeOut', onUpdate: (v) => setN(Math.round(v)) })
    return () => run.stop()
  }, [to, still])
  return <>{n}</>
}

export function Ring({ label, score, size = 72, stroke = 3.4 }: { label: string; score: number | null | undefined; size?: number; stroke?: number }) {
  const known = typeof score === 'number'
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${known ? `${score} out of 100` : 'unavailable'}`}>
      <svg viewBox="0 0 36 36" className="h-full w-full -rotate-90">
        <circle cx="18" cy="18" r="15.5" fill="none" stroke="#efe6da" strokeWidth={stroke} strokeDasharray={known ? undefined : '1.5 3'} />
        {known && score > 0 && <motion.circle cx="18" cy="18" r="15.5" fill="none" stroke={scoreColor(score)} strokeWidth={stroke} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: score / 100 }} transition={{ duration: 0.9, ease: 'easeOut' }} />}
      </svg>
      <span aria-hidden="true" className="absolute inset-0 grid place-items-center font-bold tabular-nums" style={{ fontSize: size * 0.3 }}>{known ? <Count to={score} /> : '–'}</span>
    </div>
  )
}

export function ScoreCard({ label, score, note }: { label: string; score: number | null | undefined; note?: string }) {
  return (
    <div className="card flex items-center gap-4 p-5 lg:flex-col lg:items-start">
      <Ring label={label} score={score} />
      <div className="min-w-0"><p className="font-semibold">{label}</p><p className="text-sm text-muted">{typeof score === 'number' ? note : 'Unavailable'}</p></div>
    </div>
  )
}

const BADGE: Record<Priority, string> = { Critical: 'bg-[#f8c9cf] text-[#7c1f2c]', High: 'bg-[#fbd3b8] text-[#74360f]', Medium: 'bg-[#f9e6b0] text-[#654808]', Low: 'bg-sky text-[#224a73]' }
export const Badge = ({ priority }: { priority: Priority }) => <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${BADGE[priority]}`}>{priority}</span>

export function IssueCard({ issue }: { issue: Issue }) {
  return (
    <article className="card p-6">
      <div className="flex items-start justify-between gap-3"><h3 className="text-lg leading-snug">{issue.title}</h3><Badge priority={issue.priority} /></div>
      <p className="mt-2 break-words">{issue.description}</p>
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold">Why it matters</dt><dd className="mt-1 text-muted">{issue.why_it_matters}</dd></div>
        <div><dt className="font-semibold">How to fix it <span className="font-normal text-muted">({issue.effort.toLowerCase()} fix)</span></dt><dd className="mt-1 break-words text-muted">{issue.solution}</dd></div>
      </dl>
    </article>
  )
}

export const PageTitle = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="mb-7"><h1 className="text-3xl sm:text-4xl">{title}</h1>{children && <div className="mt-2 max-w-2xl text-muted">{children}</div>}</div>
)

export const Loading = ({ text = 'Loading' }: { text?: string }) => <div role="status" className="card flex items-center justify-center gap-3 p-12 text-center"><Loader2 className="shrink-0 animate-spin text-plum" />{text}</div>

export const ErrorState = ({ message, onRetry }: { message: string; onRetry?: () => void }) => (
  <div role="alert" className="card p-10 text-center"><AlertTriangle className="mx-auto mb-3 text-[#d0505f]" /><p className="mx-auto max-w-md">{message}</p>{onRetry && <button className="btn-ghost mt-5" onClick={onRetry}>Try again</button>}</div>
)

export const Empty = ({ text }: { text: string }) => (
  <div className="card bg-gradient-to-br from-lavender/60 to-pink/50 p-12 text-center"><p className="mb-5 text-lg">{text}</p><Link to="/dashboard/new" className="btn-primary">New audit</Link></div>
)
