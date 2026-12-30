import { AlertTriangle, ArrowRight, CircleCheck, CircleHelp, RotateCw } from 'lucide-react'
import Clay from './Clay'
import FlipCard from './FlipCard'
import { Badge, Ring } from './ui'
import { CARDS, cardData, status, type CardKey } from '../lib/cards'
import { plural } from '../lib/format'
import type { Audit } from '../lib/types'

type Card = (typeof CARDS)[number]

function Front({ card, audit }: { card: Card; audit: Audit }) {
  const { score, issues, stats, missing, results } = cardData(audit, card.key)
  const Icon = score == null ? CircleHelp : score >= 75 ? CircleCheck : AlertTriangle
  const measured = score != null || results.some((r) => r.status !== 'no_data')
  return (
    <>
      <span className="flex items-start justify-between gap-3"><span className="float block"><Clay name={card.key} color={card.solid} /></span><span className="rounded-full bg-white/75 p-1.5"><Ring label={`${card.name} score`} score={score} size={72} stroke={3.6} /></span></span>
      <span className="mt-5 block font-display text-[1.7rem] leading-tight">{card.name}</span>
      <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[.8rem] font-semibold">
        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/75 px-2.5 py-1"><Icon size={14} aria-hidden="true" />{status(score)}</span>
        <span className="whitespace-nowrap rounded-full bg-white/75 px-2.5 py-1">{measured ? plural(issues.length, 'issue') : 'No data'}</span>
      </span>
      <span className="mt-3 block text-[.95rem] leading-snug text-ink/80">{score == null && missing ? missing : card.blurb}</span>
      <span className="mt-auto block pt-4"><span className="block divide-y divide-ink/10 rounded-2xl bg-white/60 px-3.5 py-1 text-sm">{stats.map(([label, value]) => <span key={label} className="flex items-baseline justify-between gap-2 py-1.5"><span className="text-ink/80">{label}</span><span className="whitespace-nowrap font-bold tabular-nums">{value}</span></span>)}</span></span>
      <span className="mt-3 flex items-center gap-1.5 text-sm font-semibold"><RotateCw size={14} aria-hidden="true" />Turn over for details</span>
    </>
  )
}

function Back({ card, audit, onOpen }: { card: Card; audit: Audit; onOpen: (key: CardKey) => void }) {
  const { issues, results, facts, summary } = cardData(audit, card.key)
  const top = issues.slice(0, 5)
  return (
    <>
      <h3 className="font-display text-2xl font-normal">{card.name}</h3>
      <p className="mt-1.5 text-sm text-muted">{summary}</p>
      <button type="button" onClick={() => onOpen(card.key)} className="btn-primary mt-3 w-full !py-2.5">Open the full report<ArrowRight size={16} aria-hidden="true" /></button>
      {top.length > 0 && <><h4 className="mt-5 font-semibold">{card.key === 'health' ? 'Fix these first' : 'Problems and fixes'}</h4>
        <ul className="mt-2 space-y-2.5">{top.map((i) => <li key={i.key} className="rounded-2xl bg-cream p-3.5 text-sm"><Badge priority={i.priority} /><span className="mt-2 block font-semibold leading-snug">{i.title}</span><span className="mt-1 block break-words text-muted">{i.solution}</span></li>)}</ul>
        {issues.length > top.length && <p className="mt-2 text-sm text-muted">And {issues.length - top.length} more in the full report.</p>}</>}
      {facts.length > 0 && <><h4 className="mt-5 font-semibold">{card.key === 'performance' ? 'Phone / computer' : card.key === 'health' ? 'Scores by area' : 'What we measured'}</h4>
        <dl className="mt-1 divide-y divide-line text-sm">{facts.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="shrink-0 text-muted">{k}</dt><dd className="line-clamp-2 min-w-0 break-words text-right font-medium">{v}</dd></div>)}</dl></>}
      {results.length > 0 && <><h4 className="mt-5 font-semibold">Every check</h4><CheckList audit={audit} card={card.key} /></>}
    </>
  )
}

export function CheckList({ audit, card }: { audit: Audit; card: CardKey }) {
  const { results } = cardData(audit, card)
  const order = { failed: 0, passed: 1, no_data: 2 }
  return (
    <ul className="mt-2 space-y-1.5 text-sm">
      {[...results].sort((a, b) => order[a.status] - order[b.status]).map((r) => (
        <li key={r.key} className={`flex items-start gap-2 ${r.status === 'no_data' ? 'text-muted' : ''}`}>
          {r.status === 'passed' ? <CircleCheck size={17} className="mt-0.5 shrink-0 text-[#2c7557]" aria-label="Passed" /> : r.status === 'failed' ? <AlertTriangle size={17} className="mt-0.5 shrink-0 text-[#b8472f]" aria-label="To fix" /> : <CircleHelp size={17} className="mt-0.5 shrink-0" aria-label="Not measured" />}
          <span className="min-w-0">{r.title}{r.status === 'no_data' && <>: not measured{r.reason && <span className="block text-xs">{r.reason}</span>}</>}</span>
        </li>
      ))}
    </ul>
  )
}

export default function AuditCards({ audit, onOpen }: { audit: Audit; onOpen: (key: CardKey) => void }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 min-[1360px]:grid-cols-4">
      {CARDS.map((card) => <FlipCard key={card.key} label={card.name} tone={card.tone} front={<Front card={card} audit={audit} />} back={<Back card={card} audit={audit} onOpen={onOpen} />} />)}
    </div>
  )
}
