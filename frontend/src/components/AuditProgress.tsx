import { Check, Minus } from 'lucide-react'
import Clay from './Clay'
import { CARDS } from '../lib/cards'
import { host } from '../lib/format'
import type { Audit } from '../lib/types'

export default function AuditProgress({ audit }: { audit: Audit }) {
  const steps = audit.progress ?? []
  const done = steps.filter((s) => s.state === 'done' || s.state === 'failed').length
  const now = steps.filter((s) => s.state === 'running')
  const card = CARDS[Math.min(done, CARDS.length - 1)]
  return (
    <section className={`overflow-hidden rounded-[2.25rem] bg-gradient-to-br ${card.tone} p-6 shadow-soft transition-colors sm:p-10`}>
      <div className="grid items-center gap-8 md:grid-cols-[auto_1fr]">
        <div className="mx-auto grid w-44 place-items-center"><div className="hop"><Clay name={card.key} color={card.solid} size={132} /></div><span aria-hidden="true" className="mt-3 h-3 w-24 rounded-[50%] bg-ink/10 blur-[3px]" /></div>
        <div className="min-w-0">
          <h1 className="break-words text-3xl sm:text-4xl">Checking {host(audit.url)}</h1>
          <p role="status" className="mt-2 text-ink/80">{now.length ? `${now.map((s, i) => (i ? s.label.toLowerCase() : s.label)).join(', ')}…` : 'Getting ready…'}</p>
          <div role="progressbar" aria-label="Audit progress" aria-valuemin={0} aria-valuemax={steps.length || 7} aria-valuenow={done} className="mt-5 h-3.5 overflow-hidden rounded-full bg-white/60"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${steps.length ? Math.max(4, (done / steps.length) * 100) : 4}%`, background: card.solid }} /></div>
          <ol className="mt-6 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
            {steps.map((s, i) => (
              <li key={s.key} className={`flex items-center gap-3 ${s.state === 'waiting' ? 'text-ink/65' : ''}`}>
                <span key={s.state} className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${s.state === 'waiting' ? 'bg-white/50' : 'bead text-white shadow-soft'}`} style={s.state === 'waiting' ? undefined : { background: s.state === 'failed' ? '#675f73' : CARDS[i % CARDS.length].solid }}>
                  {s.state === 'done' ? <Check size={16} aria-label="Done" /> : s.state === 'failed' ? <Minus size={16} aria-label="Could not be measured" /> : s.state === 'running' ? <span className="h-2.5 w-2.5 animate-ping rounded-full bg-white" /> : null}
                </span>
                {s.label}
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-ink/75">The phone and computer tests use a real browser, so this usually takes about a minute. You can leave this page and come back.</p>
        </div>
      </div>
    </section>
  )
}
