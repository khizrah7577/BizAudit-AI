import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useParams } from 'react-router-dom'
import { Check, Download } from 'lucide-react'
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, ErrorState, IssueCard, Loading, PageTitle, Ring, ScoreCard } from '../../components/ui'
import { downloadPdf, getAudit } from '../../lib/api'
import type { Audit, Category, Metrics, Recommendations } from '../../lib/types'
import { SCORE_LABELS } from './scores'

const TABS = ['Summary', 'Action plan', 'SEO', 'Performance', 'Mobile', 'Accessibility', 'Security'] as const
type Tab = (typeof TABS)[number]
type Row = [string, string]

const show = (v: number | null | undefined, unit = '') => (v == null ? 'Unavailable' : `${Math.round(v * 1000) / 1000}${unit}`)
const ms = (v: number | null) => (v == null ? 'Unavailable' : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`)
const found = (v: boolean | null | undefined) => (v == null ? 'Could not be checked' : v ? 'Found' : 'Missing')

const Rows = ({ items }: { items: Row[] }) => (
  <dl className="card divide-y divide-line px-6 py-2">{items.map(([k, v]) => <div key={k} className="grid gap-0.5 py-3.5 sm:grid-cols-[220px_1fr] sm:gap-4"><dt className="text-muted">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
)

const metricRows = (m: Metrics): Row[] => [
  ['Performance score', show(m.score)], ['Largest Contentful Paint', ms(m.lcp_ms)], ['Cumulative Layout Shift', show(m.cls)],
  ['Interaction to Next Paint', m.inp_ms == null ? 'No real-visitor data' : ms(m.inp_ms)], ['First Contentful Paint', ms(m.fcp_ms)], ['Total Blocking Time', ms(m.tbt_ms)],
]

function Issues({ audit, category }: { audit: Audit; category: Category }) {
  const list = (audit.issues ?? []).filter((i) => i.category === category)
  // The Summary tab only lists problems reaching the site; the other tabs list the rest.
  if (!list.length && category === 'availability') return null
  const unmeasured = category !== 'availability' && audit.scores?.[category] == null
  return (
    <section><h2 className="mb-4 mt-9 text-2xl">{list.length ? `${list.length} to fix` : unmeasured ? 'Not enough data' : 'Nothing to fix'}</h2>
      {list.length ? <div className="space-y-4">{list.map((i) => <IssueCard key={i.key} issue={i} />)}</div> : <p className="card p-6 text-muted">{unmeasured ? 'Too little could be measured here to say whether anything needs fixing.' : 'The checks that ran found no problems here.'}</p>}
    </section>
  )
}

function LighthouseChecks({ audit, category }: { audit: Audit; category: string }) {
  const list = (audit.performance?.mobile.failed_checks ?? []).filter((c) => c.category === category)
  if (!list.length) return null
  return (
    <details className="card p-6"><summary className="cursor-pointer font-semibold">Details from Google Lighthouse ({list.length})</summary>
      <ul className="mt-4 space-y-4">{list.map((c) => <li key={c.id}><p className="font-medium">{c.title}{c.display && <span className="font-normal text-muted"> · {c.display}</span>}</p><p className="text-sm text-muted">{c.description}</p></li>)}</ul>
    </details>
  )
}

function Plan({ plan }: { plan: Recommendations }) {
  if (!plan.phases.length) return <p className="card p-6">{plan.summary}</p>
  const tones = { 'Fix first': 'bg-pink', 'Quick wins': 'bg-peach', 'Plan next': 'bg-sky' } as Record<string, string>
  return (
    <div className="grid items-start gap-5 lg:grid-cols-3">
      {plan.phases.map((phase) => (
        <section key={phase.name} className={`rounded-pin p-4 ${tones[phase.name] ?? 'bg-lavender'}`}>
          <div className="px-2 pb-4 pt-2"><h2 className="text-2xl">{phase.name}</h2><p className="mt-1 text-sm text-ink/75">{phase.note}</p></div>
          <ul className="space-y-3">{phase.items.map((i) => <li key={i.key} className="rounded-3xl bg-paper p-5 shadow-soft"><div className="mb-2 flex items-center gap-2"><Badge priority={i.priority} /><span className="text-xs text-muted">{i.effort} fix</span></div><h3>{i.title}</h3><p className="mt-1 break-words text-sm text-muted">{i.solution}</p></li>)}</ul>
        </section>
      ))}
    </div>
  )
}

function Panel({ audit, tab }: { audit: Audit; tab: Tab }) {
  const { availability: av, seo, performance: perf, scores, recommendations: plan, site } = audit
  if (!av || !perf || !scores || !plan) return <ErrorState message="This audit was made with an older version. Run it again to see the new results." />
  const noHtml = <ErrorState message={audit.seo_error ?? 'The page content is unavailable.'} />

  if (tab === 'Summary') return (
    <div className="space-y-5">
      <section className="grid items-center gap-7 rounded-[2.25rem] bg-gradient-to-br from-lavender to-pink p-7 shadow-soft sm:grid-cols-[auto_1fr] sm:p-9">
        <div className="w-fit rounded-full bg-paper p-3"><Ring label="Overall score" score={scores.overall} size={136} stroke={3} /></div>
        <div><h2 className="text-3xl">{scores.grade ?? 'No overall score'}</h2><p className="mt-2 max-w-xl text-ink/80">{plan.summary}</p>
          {scores.overall != null && scores.coverage < 100 && <p className="mt-3 text-sm text-ink/75">Based on {scores.coverage}% of the scoring weight, because some data was unavailable.</p>}</div>
      </section>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{SCORE_LABELS.map(([k, label]) => <ScoreCard key={k} label={label} score={scores[k]} note={scores.sources[k]} />)}</div>
      {audit.insights && <div className="card p-6"><h2 className="mb-2 text-xl">Extra notes</h2><p className="whitespace-pre-line">{audit.insights.text}</p><p className="mt-3 text-sm text-muted">Written by an AI model ({audit.insights.provider}). It does not affect the scores.</p></div>}
      <Rows items={[['Website', av.available ? 'Online' : 'Unavailable'], ['HTTP status', show(av.status_code)], ['Response time', ms(av.response_time_ms)], ['Final address', av.final_url], ['Redirects', av.redirects.length ? av.redirects.map((r) => `${r.status} → ${r.to}`).join(', ') : 'None'], ...(av.error ? [['Connection error', av.error] as Row] : [])]} />
      <Issues audit={audit} category="availability" />
      {plan.strengths.length > 0 && <section className="card p-6"><h2 className="mb-4 text-2xl">What already works</h2><ul className="grid gap-x-6 gap-y-2.5 sm:grid-cols-2">{plan.strengths.map((s) => <li key={s.key} className="flex items-start gap-2.5"><Check size={18} className="mt-0.5 shrink-0 text-[#3d9470]" />{s.title}</li>)}</ul></section>}
    </div>
  )

  if (tab === 'Action plan') return <Plan plan={plan} />

  if (tab === 'SEO') return (
    <div className="space-y-5">
      {!seo ? noHtml : <><Rows items={[['Page title', seo.title || 'Missing'], ['Meta description', seo.meta_description || 'Missing'], ['Main heading (H1)', seo.h1.join(' | ') || 'Missing'], ['Section headings (H2)', seo.h2.join(' | ') || 'Missing'], ['Canonical address', seo.canonical ?? 'Missing'], ['Robots meta', seo.robots_meta ?? 'Not set'], ['Social sharing tags', Object.keys(seo.open_graph).join(', ') || 'Missing'], ['Structured data', found(seo.structured_data)], ['Words in the HTML', String(seo.word_count)], ['Links', `${seo.internal_links} internal, ${seo.external_links} external`], ['robots.txt', found(site?.robots_txt)], ['XML sitemap', site?.sitemap_url ?? found(site?.sitemap_xml)]]} />
        {seo.truncated && <p className="text-sm text-muted">This page is very large, so only the first part was read.</p>}
        <LighthouseChecks audit={audit} category="seo" /><Issues audit={audit} category="seo" /></>}
    </div>
  )

  if (tab === 'Performance') {
    const any = perf.mobile.available || perf.desktop.available
    const chart = ([['Largest paint', 'lcp_ms'], ['First paint', 'fcp_ms'], ['Blocking', 'tbt_ms']] as const).map(([name, k]) => ({ name, Mobile: perf.mobile[k], Desktop: perf.desktop[k] }))
    if (!any) return <div className="card bg-gradient-to-br from-peach/60 to-pink/40 p-9"><h2 className="text-2xl">Speed was not measured</h2><p className="mt-2 max-w-xl">{perf.mobile.error}</p><p className="mt-2 max-w-xl text-muted">We don’t estimate speed, so this part is left out of the score.</p></div>
    return (
      <div className="space-y-5">
        {(['mobile', 'desktop'] as const).map((s) => perf[s].error && <p key={s} className="card p-5"><span className="font-semibold capitalize">{s}:</span> {perf[s].error}</p>)}
        <div className="card h-80 p-6"><ResponsiveContainer><BarChart data={chart} barGap={6}><XAxis dataKey="name" stroke="#675f73" fontSize={13} tickLine={false} axisLine={false} /><YAxis stroke="#675f73" fontSize={12} width={48} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v / 1000} s`} /><Tooltip cursor={{ fill: '#e3d9f855' }} formatter={(v) => ms(Number(v))} contentStyle={{ borderRadius: 16, border: '1px solid #e9e0d3', background: '#fffdf9' }} /><Legend iconType="circle" /><Bar dataKey="Mobile" fill="#6246b8" radius={[10, 10, 4, 4]} maxBarSize={46} /><Bar dataKey="Desktop" fill="#f3a878" radius={[10, 10, 4, 4]} maxBarSize={46} /></BarChart></ResponsiveContainer></div>
        <div className="grid gap-5 xl:grid-cols-2">{(['mobile', 'desktop'] as const).map((s) => <div key={s}><h2 className="mb-3 text-xl capitalize">{s}</h2><Rows items={metricRows(perf[s])} /></div>)}</div>
        <LighthouseChecks audit={audit} category="performance" /><Issues audit={audit} category="performance" />
      </div>
    )
  }

  if (tab === 'Mobile') return (
    <div className="space-y-5">
      <Rows items={[['Viewport', seo ? seo.viewport ?? 'Missing' : 'Unavailable'], ['Mobile speed score', show(perf.mobile.score)], ['Tap targets', perf.mobile.tap_target_passed == null ? 'Unavailable' : perf.mobile.tap_target_passed ? 'Large enough' : 'Problems reported'], ['Images with several sizes', seo ? String(seo.responsive_signals.srcset_images) : 'Unavailable']]} />
      <p className="text-sm text-muted">These come from the page’s HTML and Google Lighthouse. Nobody has looked at the layout itself.</p>
      <Issues audit={audit} category="mobile" />
    </div>
  )

  if (tab === 'Accessibility') return (
    <div className="space-y-5">
      {!seo ? noHtml : <><Rows items={[['Page language', seo.lang ?? 'Missing'], ['Images without alt text', `${seo.images_missing_alt} of ${seo.images_total}`], ['Form fields without a label', `${seo.form_fields_unlabelled} of ${seo.form_fields}`], ['Links without a name', `${seo.links_unnamed} of ${seo.links_total}`], ['Lighthouse accessibility score', show(perf.mobile.accessibility_score)]]} />
        <p className="text-sm text-muted">Automated checks catch only some accessibility problems. Test with a keyboard and a screen reader too.</p>
        <LighthouseChecks audit={audit} category="accessibility" /><Issues audit={audit} category="accessibility" /></>}
    </div>
  )

  return (
    <div className="space-y-5">
      <Rows items={[['HTTPS', av.https ? 'Yes' : 'No'], ['Insecure resources in the HTML', !seo ? 'Unavailable' : seo.insecure_resources == null ? 'Not applicable' : String(seo.insecure_resources)], ...Object.entries(site?.headers ?? {}).map(([k, v]): Row => [k, v ?? 'Not set']), ['Lighthouse best practices score', show(perf.mobile.best_practices_score)]]} />
      <p className="text-sm text-muted">This checks basic settings only. It is not a penetration test.</p>
      <LighthouseChecks audit={audit} category="best-practices" /><Issues audit={audit} category="security" />
    </div>
  )
}

export default function AuditResult() {
  const { id = '' } = useParams()
  const [audit, setAudit] = useState<Audit | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('Summary')
  const [attempt, setAttempt] = useState(0)
  const [downloading, setDownloading] = useState(false)
  const [pdfError, setPdfError] = useState<string | null>(null)
  const tabs = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    let timer: number | undefined
    setAudit(null)
    setError(null)
    const poll = async () => {
      try {
        const next = await getAudit(id)
        if (!active) return
        setAudit(next)
        if (next.status === 'queued' || next.status === 'running') timer = window.setTimeout(poll, 3000)
      } catch (e) {
        if (active) setError((e as Error).message)
      }
    }
    poll()
    return () => { active = false; window.clearTimeout(timer) }
  }, [id, attempt])

  if (error) return <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />
  if (!audit) return <Loading />
  if (audit.status === 'queued' || audit.status === 'running') return <Loading text={`Auditing ${audit.url}. This can take a minute or two.`} />
  if (audit.status === 'failed') return <ErrorState message={audit.error ?? 'The audit failed.'} />

  function onKey(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    const next = (TABS.indexOf(tab) + step + TABS.length) % TABS.length
    setTab(TABS[next])
    ;(tabs.current?.children[next] as HTMLElement | undefined)?.focus()
  }
  const download = () => {
    setDownloading(true)
    setPdfError(null)
    downloadPdf(id).catch((e: Error) => setPdfError(e.message)).finally(() => setDownloading(false))
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-x-6">
        <PageTitle title="Audit results"><p className="break-all">{audit.url}</p></PageTitle>
        <button className="btn-ghost mb-6" disabled={downloading} onClick={download}><Download size={17} />{downloading ? 'Preparing' : 'Download PDF'}</button>
      </div>
      {pdfError && <p role="alert" className="mb-5 font-medium text-[#a8323f]">{pdfError}</p>}
      <div ref={tabs} role="tablist" aria-label="Audit sections" onKeyDown={onKey} className="-mx-1 mb-6 flex gap-1.5 overflow-x-auto p-1">
        {TABS.map((t) => <button key={t} role="tab" id={`tab-${t}`} aria-controls="panel" aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)} className={`whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${tab === t ? 'bg-ink text-white' : 'text-muted hover:bg-white/80 hover:text-ink'}`}>{t}</button>)}
      </div>
      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}><Panel audit={audit} tab={tab} /></div>
    </div>
  )
}
