import { Link } from 'react-router-dom'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty, ErrorState, Loading, ScoreCard } from '../../components/ui'
import { listAudits } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'

export default function Overview() {
  const { data, error, retry } = useAsync(listAudits)
  if (error) return <ErrorState message={error} onRetry={retry} />
  if (!data) return <Loading />
  const latest = data[0]
  if (!latest) return <Empty text="No audits yet. Your latest results will appear here." />
  const av = latest.availability
  const count = (p: string) => latest.issues?.filter((i) => i.priority === p).length ?? 0

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl">Overview</h1><p className="break-all text-sm text-slate-400">{latest.url} · {new Date(latest.created_at).toLocaleString()}</p></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[['Audit status', latest.status], ['Availability', av ? (av.available ? 'Online' : 'Unavailable') : '—'], ['Response time', av?.response_time_ms != null ? `${av.response_time_ms} ms` : '—'], ['Detected issues', latest.issues ? String(latest.issues.length) : '—']].map(([k, v]) => (
          <div key={k} className="glass p-5"><p className="text-xs uppercase text-slate-500">{k}</p><p className="mt-1 font-display text-xl capitalize text-white">{v}</p></div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <ScoreCard label="Performance" score={latest.scores?.performance} note="Google, mobile" />
        <ScoreCard label="SEO" score={latest.scores?.seo} note="BizAudit rules" />
        <ScoreCard label="Mobile" score={latest.scores?.mobile} note="BizAudit rules" />
      </div>
      {latest.issues && (
        <div className="glass h-64 p-4">
          <p className="mb-2 text-sm">Issues by priority</p>
          <ResponsiveContainer width="100%" height="88%">
            <BarChart data={['Critical', 'High', 'Medium', 'Low'].map((p) => ({ name: p, issues: count(p) }))}>
              <XAxis dataKey="name" stroke="#64748b" fontSize={12} /><YAxis allowDecimals={false} stroke="#64748b" fontSize={12} width={28} />
              <Tooltip cursor={{ fill: '#ffffff0d' }} contentStyle={{ background: '#101018', border: '1px solid #ffffff22' }} />
              <Bar dataKey="issues" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      <Link to={`/dashboard/audits/${latest.id}`} className="btn-primary">View full results</Link>
    </div>
  )
}
