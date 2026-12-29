import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Badge, Empty, ErrorState, Loading, PageTitle, Ring, ScoreCard } from '../../components/ui'
import { listAudits } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'
import type { Audit, Priority } from '../../lib/types'
import { SCORE_LABELS } from './scores'

const TONES: Record<Priority, string> = { Critical: 'bg-[#e58791]', High: 'bg-[#f3a878]', Medium: 'bg-[#ecc85f]', Low: 'bg-[#93bdea]' }

function Priorities({ audit }: { audit: Audit }) {
  const counts = (Object.keys(TONES) as Priority[]).map((p) => [p, audit.issues?.filter((i) => i.priority === p).length ?? 0] as const)
  const max = Math.max(1, ...counts.map(([, n]) => n))
  return (
    <div className="card p-6">
      <h2 className="mb-5 text-xl">Issues by priority</h2>
      <ul className="space-y-4">
        {counts.map(([p, n], i) => (
          <li key={p} className="grid grid-cols-[4.5rem_1fr_1.5rem] items-center gap-3 text-sm">
            <span>{p}</span>
            <span className="h-3.5 overflow-hidden rounded-full bg-[#f3ebdf]"><motion.span className={`block h-full rounded-full ${TONES[p]}`} initial={{ width: 0 }} animate={{ width: `${(n / max) * 100}%` }} transition={{ delay: 0.1 * i, duration: 0.7, ease: 'easeOut' }} /></span>
            <span className="text-right font-semibold tabular-nums">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Overview() {
  const { data, error, retry } = useAsync(listAudits)
  if (error) return <ErrorState message={error} onRetry={retry} />
  if (!data) return <Loading />
  if (!data.length) return <><PageTitle title="Overview" /><Empty text="Run your first audit and the results will show up here." /></>
  const latest = data.find((a) => a.status === 'completed' && a.recommendations) ?? data[0]
  const { scores, recommendations: plan } = latest
  if (!scores || !plan) return <><PageTitle title="Overview" /><div className="card p-8"><p className="break-all font-semibold">{latest.url}</p><p className="my-4 text-muted">{latest.status === 'failed' ? latest.error : 'This audit is still running.'}</p><Link className="btn-primary" to={`/dashboard/audits/${latest.id}`}>Open audit</Link></div></>
  const next = plan.phases.flatMap((p) => p.items).slice(0, 4)

  return (
    <div className="space-y-5">
      <PageTitle title="Overview">Your latest finished audit, from {new Date(latest.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}.</PageTitle>
      <section className="grid items-center gap-7 rounded-[2.25rem] border border-white/70 bg-gradient-to-br from-lavender to-pink p-7 shadow-soft sm:grid-cols-[auto_1fr] sm:p-9">
        <div className="w-fit rounded-full bg-paper p-3"><Ring label="Overall score" score={scores.overall} size={136} stroke={3} /></div>
        <div className="min-w-0">
          <p className="break-all text-sm font-medium text-ink/75">{latest.url}</p>
          <h2 className="mt-1 text-3xl">{scores.grade ?? 'No overall score'}</h2>
          <p className="mb-5 mt-2 max-w-xl text-ink/80">{plan.summary}</p>
          <Link to={`/dashboard/audits/${latest.id}`} className="btn-primary">See full results</Link>
        </div>
      </section>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{SCORE_LABELS.map(([k, label]) => <ScoreCard key={k} label={label} score={scores[k]} note={scores.sources[k]} />)}</div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Priorities audit={latest} />
        <div className="card p-6"><h2 className="mb-4 text-xl">Do these next</h2>{next.length ? <ul className="divide-y divide-line">{next.map((i) => <li key={i.key} className="flex items-center justify-between gap-3 py-3"><span>{i.title}</span><Badge priority={i.priority} /></li>)}</ul> : <p className="text-muted">Nothing to fix from the checks that ran.</p>}</div>
      </div>
    </div>
  )
}
