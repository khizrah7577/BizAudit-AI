import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Download, RefreshCw, Sparkles } from 'lucide-react'
import AuditCards from '../../components/AuditCards'
import AuditProgress from '../../components/AuditProgress'
import { ErrorState, Loading, Ring } from '../../components/ui'
import { downloadPdf, getAudit, getHealth, runAudit, startAudit } from '../../lib/api'
import { CARDS, type CardKey } from '../../lib/cards'
import { host, moment } from '../../lib/format'
import type { Audit } from '../../lib/types'
import Report, { Plan } from './Report'

type View = 'cards' | 'plan' | CardKey
const VIEWS: [View, string][] = [['cards', 'All cards'], ['plan', 'Action plan'], ...CARDS.map((c): [View, string] => [c.key, c.name.replace(/ (Intelligence|Responsiveness|Analysis)$/, '')])]

function AiNotes({ audit }: { audit: Audit }) {
  const [on, setOn] = useState<boolean | null>(null)
  useEffect(() => { if (!audit.insights) getHealth().then((h) => setOn(!!h.features.insights), () => setOn(null)) }, [audit.insights])
  const notes = audit.insights
  if (!notes) return on == null ? null : <p className="flex items-start gap-3 rounded-pin border border-dashed border-ink/20 px-5 py-4 text-sm text-muted"><Sparkles size={18} className="mt-0.5 shrink-0 text-plum" aria-hidden="true" />{on ? 'AI notes could not be written for this audit. Every check, score and fix above works without them.' : 'AI notes are an optional extra and are switched off. Every check, score and fix here works without them.'}</p>
  const list = (title: string, items?: string[]) => !!items?.length && <div><h3>{title}</h3><ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">{items.map((x) => <li key={x}>{x}</li>)}</ul></div>
  return (
    <section className="card p-6 sm:p-8"><h2 className="flex items-center gap-2.5 text-2xl"><Sparkles size={22} className="text-plum" aria-hidden="true" />What this means for your business</h2><p className="mt-3 max-w-3xl whitespace-pre-line">{notes.text}</p>
      <div className="mt-5 grid gap-6 md:grid-cols-2">{list('Observations', notes.business_insights)}{list('Suggestions', notes.recommendations)}</div><p className="mt-5 text-sm text-muted">Written by an AI model ({notes.model ?? notes.provider}) from the findings in this audit. It does not affect the scores.</p></section>
  )
}

export default function AuditResult() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [audit, setAudit] = useState<Audit | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState<'pdf' | 'again' | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const tabs = useRef<HTMLDivElement>(null)
  const view = VIEWS.find(([v]) => v === params.get('view'))?.[0] ?? 'cards'

  useEffect(() => {
    let active = true, polls = 0, misses = 0
    let timer: number | undefined
    setAudit(null)
    setError(null)
    const poll = async () => {
      try {
        const next = await getAudit(id)
        if (!active) return
        misses = 0
        setAudit(next)
        // If the page was closed before the audit started, start it now. Starting twice does nothing.
        if (next.status === 'queued' && ++polls === 2) runAudit(id)
        if (next.status === 'queued' || next.status === 'running') timer = window.setTimeout(poll, 2500)
      } catch (e) {
        if (!active) return
        if (++misses < 4 && polls) timer = window.setTimeout(poll, 4000)
        else setError((e as Error).message)
      }
    }
    poll()
    return () => { active = false; window.clearTimeout(timer) }
  }, [id, attempt])

  if (error) return <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />
  if (!audit) return <Loading />
  if (audit.status === 'queued' || audit.status === 'running') return <AuditProgress audit={audit} />

  async function again() {
    setBusy('again')
    setFailure(null)
    try { navigate(`/dashboard/audits/${(await startAudit(audit!.url, true)).id}`) } catch (e) { setFailure((e as Error).message) }
    setBusy(null)
  }
  if (audit.status === 'failed') return <div>{failure && <p role="alert" className="mb-4 font-medium text-[#a8323f]">{failure}</p>}<ErrorState message={audit.error ?? 'The audit failed.'} onRetry={again} /></div>
  if (!audit.availability || !audit.performance || !audit.scores || !audit.recommendations) return <ErrorState message="This audit was made with an older version. Run it again to see the results." onRetry={again} />

  const open = (next: View) => { setParams(next === 'cards' ? {} : { view: next }, { replace: true }); window.scrollTo({ top: 0 }) }
  function onKey(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const next = (VIEWS.findIndex(([v]) => v === view) + step + VIEWS.length) % VIEWS.length
    open(VIEWS[next][0])
    ;(tabs.current?.children[next] as HTMLElement | undefined)?.focus()
  }
  const download = () => {
    setBusy('pdf')
    setFailure(null)
    downloadPdf(id).catch((e: Error) => setFailure(e.message)).finally(() => setBusy(null))
  }
  const { scores, recommendations: plan } = audit

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0"><h1 className="break-words text-3xl sm:text-4xl">{host(audit.url)}</h1><p className="mt-1.5 text-muted">Measured {moment(audit.reused_from ?? audit.created_at)}{audit.reused_from && ', reused from your recent audit'}</p></div>
        <div className="flex flex-wrap gap-2"><button className="btn-ghost !px-5" disabled={!!busy} onClick={again}><RefreshCw size={16} className={busy === 'again' ? 'animate-spin' : ''} />Measure again</button><button className="btn-primary !px-5" disabled={!!busy} onClick={download}><Download size={17} />{busy === 'pdf' ? 'Preparing' : 'Download PDF'}</button></div>
      </header>
      {failure && <p role="alert" className="mb-5 font-medium text-[#a8323f]">{failure}</p>}
      <div ref={tabs} role="tablist" aria-label="Audit sections" onKeyDown={onKey} className="no-bar -mx-1 mb-6 flex gap-1.5 overflow-x-auto p-1">
        {VIEWS.map(([v, label]) => <button key={v} role="tab" id={`tab-${v}`} aria-controls="panel" aria-selected={view === v} tabIndex={view === v ? 0 : -1} onClick={() => open(v)} className={`whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${view === v ? 'bg-ink text-white' : 'text-muted hover:bg-white/80 hover:text-ink'}`}>{label}</button>)}
      </div>
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${view}`}>
        {view === 'plan' ? <Plan plan={plan} /> : view !== 'cards' ? <Report key={view} audit={audit} card={view} /> : (
          <div className="space-y-6">
            <section className="flex flex-wrap items-center gap-5 rounded-[2.25rem] border border-white/70 bg-gradient-to-r from-[#e6dcff] via-[#ffdfe9] to-[#ffe6d3] p-6 shadow-soft sm:gap-7 sm:p-8">
              <div className="rounded-full bg-paper p-2.5"><Ring label="Overall score" score={scores.overall} size={116} stroke={3} /></div>
              <div className="min-w-[14rem] flex-1"><h2 className="text-3xl">{scores.grade ?? 'No overall score'}</h2><p className="mt-2 max-w-2xl text-ink/80">{plan.summary}</p>{scores.overall != null && scores.coverage < 100 && <p className="mt-2 text-sm text-ink/75">Based on {scores.coverage}% of the scoring weight, because some data was unavailable.</p>}{plan.phases.length > 0 && <button className="btn-primary mt-4" onClick={() => open('plan')}>See the action plan</button>}</div>
            </section>
            <AuditCards audit={audit} onOpen={open} />
            <AiNotes audit={audit} />
          </div>
        )}
      </div>
    </div>
  )
}
