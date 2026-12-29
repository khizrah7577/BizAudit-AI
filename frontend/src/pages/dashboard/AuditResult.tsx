import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Download } from 'lucide-react'
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Badge, ErrorState, IssueCard, Loading, ScoreCard } from '../../components/ui'
import { downloadPdf, getAudit } from '../../lib/api'
import type { Audit, Category, Metrics } from '../../lib/types'

const TABS = ['Overview', 'SEO Analysis', 'Performance', 'Mobile Analysis', 'AI Recommendations'] as const
type Tab = (typeof TABS)[number]

const show = (v: number | null, unit = '') => (v == null ? 'Unavailable' : `${v}${unit}`)

function Rows({ items }: { items: [string, string][] }) {
  return <dl className="glass divide-y divide-white/5">{items.map(([k, v]) => <div key={k} className="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[200px_1fr]"><dt className="text-slate-500">{k}</dt><dd className="break-words">{v}</dd></div>)}</dl>
}

const metricRows = (m: Metrics): [string, string][] => [
  ['Performance score', show(m.score)], ['Largest Contentful Paint', show(m.lcp_ms, ' ms')], ['Cumulative Layout Shift', show(m.cls)],
  ['Interaction to Next Paint (field)', show(m.inp_ms, ' ms')], ['First Contentful Paint', show(m.fcp_ms, ' ms')], ['Total Blocking Time', show(m.tbt_ms, ' ms')],
]

function Issues({ audit, category }: { audit: Audit; category?: Category }) {
  const list = (audit.issues ?? []).filter((i) => !category || i.category === category)
  if (!list.length) return <p className="glass p-5 text-sm text-slate-400">No issues detected by the checks that ran.</p>
  return <div className="space-y-4">{list.map((i) => <IssueCard key={i.key} issue={i} />)}</div>
}

function Panel({ audit, tab }: { audit: Audit; tab: Tab }) {
  const { availability: av, seo, performance: perf, scores, ai } = audit
  if (!av || !perf || !scores || !ai) return null

  if (tab === 'Overview') return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-3"><ScoreCard label="Performance" score={scores.performance} note="Google, mobile" /><ScoreCard label="SEO" score={scores.seo} note="BizAudit rules" /><ScoreCard label="Mobile" score={scores.mobile} note="BizAudit rules" /></div>
      <Rows items={[['Availability', av.available ? 'Online' : 'Unavailable'], ['HTTP status', show(av.status_code)], ['Response time', show(av.response_time_ms, ' ms')], ['Final address', av.final_url], ['Redirects', av.redirects.length ? av.redirects.map((r) => `${r.status} → ${r.to}`).join(', ') : 'None'], ['Connection error', av.error ?? 'None']]} />
      <Issues audit={audit} />
    </div>
  )

  if (tab === 'SEO Analysis') return (
    <div className="space-y-5">
      {!seo ? <ErrorState message={audit.seo_error ?? 'SEO data is unavailable.'} /> : (
        <Rows items={[['Page title', seo.title ?? 'Missing'], ['Meta description', seo.meta_description ?? 'Missing'], ['H1', seo.h1.join(' | ') || 'Missing'], ['H2', seo.h2.join(' | ') || 'Missing'], ['Images without alt', `${seo.images_missing_alt} of ${seo.images_total}`], ['Canonical URL', seo.canonical ?? 'Missing'], ['Open Graph tags', Object.keys(seo.open_graph).join(', ') || 'Missing'], ['Robots meta', seo.robots_meta ?? 'Not set'], ['Internal / external links', `${seo.internal_links} / ${seo.external_links}`]]} />
      )}
      {seo && <Issues audit={audit} category="seo" />}
    </div>
  )

  if (tab === 'Performance') {
    const chart = ([['LCP', 'lcp_ms'], ['FCP', 'fcp_ms'], ['TBT', 'tbt_ms']] as const).map(([name, k]) => ({ name, Mobile: perf.mobile[k], Desktop: perf.desktop[k] }))
    return (
      <div className="space-y-5">
        {(['mobile', 'desktop'] as const).map((s) => perf[s].error && <p key={s} className="text-sm text-amber-300 capitalize">{s}: {perf[s].error}</p>)}
        {(perf.mobile.available || perf.desktop.available) && (
          <div className="glass h-64 p-4"><ResponsiveContainer><BarChart data={chart}><XAxis dataKey="name" stroke="#64748b" fontSize={12} /><YAxis stroke="#64748b" fontSize={12} unit="ms" width={60} /><Tooltip cursor={{ fill: '#ffffff0d' }} contentStyle={{ background: '#101018', border: '1px solid #ffffff22' }} /><Legend /><Bar dataKey="Mobile" fill="#8b5cf6" /><Bar dataKey="Desktop" fill="#22d3ee" /></BarChart></ResponsiveContainer></div>
        )}
        <div className="grid gap-4 xl:grid-cols-2">{(['mobile', 'desktop'] as const).map((s) => <div key={s}><h3 className="mb-2 capitalize">{s}</h3><Rows items={metricRows(perf[s])} /></div>)}</div>
        <Issues audit={audit} category="performance" />
      </div>
    )
  }

  if (tab === 'Mobile Analysis') return (
    <div className="space-y-5">
      <p className="text-sm text-slate-400">Based on HTML signals and Lighthouse data. No visual inspection of the layout was performed.</p>
      <Rows items={[['Viewport', seo ? seo.viewport ?? 'Missing' : 'Unavailable'], ['Mobile performance', show(perf.mobile.score)], ['Images with srcset', seo ? String(seo.responsive_signals.srcset_images) : 'Unavailable'], ['Inline media queries', seo ? (seo.responsive_signals.inline_media_queries ? 'Found' : 'None inline (external CSS is not inspected)') : 'Unavailable'], ['Tap targets', perf.mobile.tap_target_passed == null ? 'Unavailable' : perf.mobile.tap_target_passed ? 'Passed' : 'Problems reported']]} />
      <Issues audit={audit} category="mobile" />
    </div>
  )

  if (!ai.available) return <ErrorState message={`AI recommendations are unavailable. ${ai.error}`} />
  const groups = [['Main problems', ai.main_problems], ['SEO improvements', ai.seo_suggestions], ['Performance improvements', ai.performance_suggestions], ['Mobile improvements', ai.mobile_suggestions], ['Business growth', ai.business_recommendations], ['Next steps', ai.next_steps]] as const
  return (
    <div className="space-y-4">
      <div className="glass p-5"><h3 className="mb-2">Summary</h3><p className="text-sm">{ai.summary}</p></div>
      {groups.map(([title, items]) => <div key={title} className="glass p-5"><h3 className="mb-3">{title}</h3><ul className="space-y-3">{items.map((x, i) => <li key={i} className="flex items-start gap-3 text-sm"><Badge priority={x.priority} />{x.text}</li>)}</ul></div>)}
    </div>
  )
}

export default function AuditResult() {
  const { id = '' } = useParams()
  const [audit, setAudit] = useState<Audit | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('Overview')
  const [attempt, setAttempt] = useState(0)
  const [downloading, setDownloading] = useState(false)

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

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><h1 className="text-2xl">Audit results</h1><p className="break-all text-sm text-slate-400">{audit.url}</p></div>
        <button className="btn-primary" disabled={downloading} onClick={() => { setDownloading(true); downloadPdf(id).catch((e: Error) => setError(e.message)).finally(() => setDownloading(false)) }}><Download size={16} />Download PDF</button>
      </div>
      <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-white/10">
        {TABS.map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm ${tab === t ? 'border-cyanx text-white' : 'border-transparent text-slate-500'}`}>{t}</button>)}
      </div>
      <Panel audit={audit} tab={tab} />
    </div>
  )
}
