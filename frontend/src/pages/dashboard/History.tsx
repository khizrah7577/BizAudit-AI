import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import { Empty, ErrorState, Loading } from '../../components/ui'
import { downloadPdf, listAudits } from '../../lib/api'
import { useAsync } from '../../lib/useAsync'

export default function History({ reportsOnly = false }: { reportsOnly?: boolean }) {
  const { data, error, retry } = useAsync(listAudits)
  const [failure, setFailure] = useState<string | null>(null)
  if (error) return <ErrorState message={error} onRetry={retry} />
  if (!data) return <Loading />
  const rows = reportsOnly ? data.filter((a) => a.status === 'completed') : data

  return (
    <div>
      <h1 className="mb-6 text-2xl">{reportsOnly ? 'Reports' : 'Audit History'}</h1>
      {failure && <p role="alert" className="mb-3 text-sm text-rose-400">{failure}</p>}
      {!rows.length ? <Empty text={reportsOnly ? 'Finished audits can be downloaded here.' : 'No audits yet.'} /> : (
        <div className="glass overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-xs uppercase text-slate-500"><tr>{['Website', 'Date', 'Status', 'Issues', ''].map((h, i) => <th key={i} className="px-4 py-3">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-t border-white/5">
                  <td className="max-w-[240px] truncate px-4 py-3"><Link className="text-cyanx" to={`/dashboard/audits/${a.id}`}>{a.url}</Link></td>
                  <td className="px-4 py-3">{new Date(a.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 capitalize">{a.status}</td>
                  <td className="px-4 py-3">{a.issues?.length ?? '—'}</td>
                  <td className="px-4 py-3">{a.status === 'completed' && <button aria-label={`Download PDF for ${a.url}`} onClick={() => { setFailure(null); downloadPdf(a.id).catch((e: Error) => setFailure(e.message)) }}><Download size={16} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
