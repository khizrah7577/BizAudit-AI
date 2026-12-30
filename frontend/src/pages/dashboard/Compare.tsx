import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Badge, Empty, ErrorState, Loading, PageTitle, Ring } from '../../components/ui'
import { getAudit, listAudits } from '../../lib/api'
import { CARDS, type CardKey } from '../../lib/cards'
import { day, host, ms, num, size } from '../../lib/format'
import type { Audit } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'

const COLORS = ['#6246b8', '#ec8a4f']
const area = (a: Audit, key: CardKey) => (key === 'health' ? a.scores?.overall : a.scores?.[key]) ?? null

function Picker({ label, value, options, onChange, color }: { label: string; value: string; options: Audit[]; onChange: (id: string) => void; color: string }) {
  return <label className="block min-w-0"><span className="mb-1.5 flex items-center gap-2 text-sm font-semibold"><span className="h-3 w-3 rounded-full" style={{ background: color }} />{label}</span><select className="input" value={value} onChange={(e) => onChange(e.target.value)}>{options.map((a) => <option key={a.id} value={a.id}>{host(a.url)}, {day(a.created_at)}{a.scores?.overall == null ? '' : ` (${a.scores.overall})`}</option>)}</select></label>
}

export default function Compare() {
  const { data, error, retry } = useAsync(listAudits)
  const [params, setParams] = useSearchParams()
  const [pair, setPair] = useState<[Audit, Audit] | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const done = data?.filter((a) => a.status === 'completed' && a.scores) ?? []
  const a = done.find((x) => x.id === params.get('a'))?.id ?? done[0]?.id
  const b = done.find((x) => x.id === params.get('b'))?.id ?? done.find((x) => x.id !== a)?.id

  useEffect(() => {
    if (!a || !b) return
    let active = true
    setPair(null)
    setFailure(null)
    Promise.all([getAudit(a), getAudit(b)]).then((p) => { if (active) setPair(p as [Audit, Audit]) }, (e: Error) => { if (active) setFailure(e.message) })
    return () => { active = false }
  }, [a, b])

  if (error) return <ErrorState message={error} onRetry={retry} />
  if (!data) return <Loading />
  if (!a || !b) return <><PageTitle title="Compare" /><Empty text={done.length ? 'Audit one more page, and you can compare the two here.' : 'Audit two pages, and you can compare them here.'} /></>

  const metric = (x: Audit, k: 'lcp_ms' | 'cls' | 'tbt_ms' | 'speed_index_ms', s: 'mobile' | 'desktop') => (k === 'cls' ? num(x.performance?.[s][k]) : ms(x.performance?.[s][k]))
  const rows: [string, (x: Audit) => string][] = [
    ['Issues found', (x) => String(x.issues?.length ?? 0)], ['Server response', (x) => ms(x.availability?.response_time_ms)], ['Largest paint, phone', (x) => metric(x, 'lcp_ms', 'mobile')], ['Largest paint, computer', (x) => metric(x, 'lcp_ms', 'desktop')],
    ['Layout shift, phone', (x) => metric(x, 'cls', 'mobile')], ['Blocking time, phone', (x) => metric(x, 'tbt_ms', 'mobile')], ['Speed Index, phone', (x) => metric(x, 'speed_index_ms', 'mobile')], ['Page weight, phone', (x) => size(x.browser?.resources.mobile?.bytes)],
    ['Broken links', (x) => num(x.links?.broken.length)], ['Words', (x) => num(x.content?.word_count ?? x.seo?.word_count)], ['Reading ease', (x) => num(x.content?.readability?.reading_ease)],
  ]
  const only = (x: Audit, y: Audit) => (x.issues ?? []).filter((i) => !(y.issues ?? []).some((j) => j.key === i.key)).slice(0, 8)

  return (
    <div className="space-y-6">
      <PageTitle title="Compare">Put two sites side by side, or the same page before and after a change.</PageTitle>
      <div className="card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6"><Picker label="First" color={COLORS[0]} value={a} options={done} onChange={(id) => setParams({ a: id, b: id === b ? a : b }, { replace: true })} /><Picker label="Second" color={COLORS[1]} value={b} options={done} onChange={(id) => setParams({ a: id === a ? b : a, b: id }, { replace: true })} /></div>
      {failure ? <ErrorState message={failure} /> : !pair ? <Loading /> : <>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{pair.map((x, i) => <div key={x.id} className={`flex items-center gap-5 rounded-pin bg-gradient-to-br p-5 shadow-soft ${i ? 'from-[#ffbf94] to-[#ffe6d3]' : 'from-[#cbb6ff] to-[#efe6ff]'}`}><div className="rounded-full bg-paper p-2"><Ring label={`Overall score of ${host(x.url)}`} score={x.scores?.overall} size={84} /></div><div className="min-w-0"><p className="break-words text-lg font-semibold leading-snug">{host(x.url)}</p><p className="text-sm text-ink/75">{x.scores?.grade ?? 'No overall score'}, {day(x.created_at)}</p></div></div>)}</div>
        <section className="card p-5 sm:p-7"><h2 className="mb-5 text-2xl">Scores by area</h2><ul className="space-y-5">{CARDS.slice(1).map((c) => <li key={c.key} className="grid grid-cols-1 gap-2 sm:grid-cols-[11rem_1fr] sm:items-center"><span className="text-sm font-semibold">{c.name}</span><div className="space-y-1.5">{pair.map((x, i) => { const s = area(x, c.key); return <div key={i} className="flex items-center gap-3"><span className="h-3.5 flex-1 overflow-hidden rounded-full bg-[#f3ebdf]"><span className="block h-full rounded-full transition-[width] duration-700" style={{ width: `${s ?? 0}%`, background: COLORS[i] }} /></span><span className="w-8 text-right text-sm font-semibold tabular-nums" aria-label={`${host(x.url)}: ${s ?? 'not measured'}`}>{s ?? '–'}</span></div> })}</div></li>)}</ul></section>
        <div className="card overflow-x-auto" tabIndex={0} role="region" aria-label="Measurements"><table className="w-full text-left text-sm"><thead><tr className="border-b border-line"><th scope="col" className="px-5 py-3.5">Measurement</th>{pair.map((x, i) => <th key={i} scope="col" className="px-5 py-3.5"><span className="flex items-center gap-2 break-all"><span className="h-3 w-3 shrink-0 rounded-full" style={{ background: COLORS[i] }} />{host(x.url)}</span></th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map(([name, get]) => <tr key={name}><th scope="row" className="px-5 py-3 font-normal text-muted">{name}</th>{pair.map((x, i) => <td key={i} className="px-5 py-3 tabular-nums">{get(x)}</td>)}</tr>)}</tbody></table></div>
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">{([[0, 1], [1, 0]] as const).map(([i, j]) => { const list = only(pair[i], pair[j]); return <section key={i} className="card p-6"><h2 className="mb-3 flex items-center gap-2.5 text-xl"><span className="h-3 w-3 shrink-0 rounded-full" style={{ background: COLORS[i] }} /><span className="min-w-0 break-words">Only on {host(pair[i].url)}{pair[i].url === pair[j].url && `, ${day(pair[i].created_at)}`}</span></h2>{list.length ? <ul className="divide-y divide-line">{list.map((x) => <li key={x.key} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span>{x.title}</span><Badge priority={x.priority} /></li>)}</ul> : <p className="text-muted">No issues that the other one doesn’t have.</p>}</section> })}</div>
      </>}
    </div>
  )
}
