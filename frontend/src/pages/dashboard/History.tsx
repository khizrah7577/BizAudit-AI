import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import { Empty, ErrorState, Loading, PageTitle, Ring } from '../../components/ui'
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
      <PageTitle title={reportsOnly ? 'Reports' : 'Audit history'} />
      {failure && <p role="alert" className="mb-3 text-sm font-medium text-[#a8323f]">{failure}</p>}
      {!rows.length ? <Empty text={reportsOnly ? 'Finished audits can be downloaded here.' : 'No audits yet.'} /> : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {rows.map((a) => (
            <li key={a.id} className="card relative flex min-w-0 items-center gap-4 p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-lift">
              <Ring label="Overall score" score={a.scores?.overall} size={64} />
              <div className="min-w-0 flex-1">
                <Link className="block truncate font-semibold after:absolute after:inset-0 after:rounded-pin" to={`/dashboard/audits/${a.id}`}>{a.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}</Link>
                <p className="mt-0.5 text-sm text-muted">{new Date(a.created_at).toLocaleDateString([], { dateStyle: 'medium' })}, {a.status === 'completed' ? `${a.issues?.length ?? 0} ${a.issues?.length === 1 ? 'issue' : 'issues'}` : a.status}</p>
              </div>
              {a.status === 'completed' && <button className="relative z-10 rounded-full p-3 text-muted transition-colors hover:bg-lavender hover:text-ink" aria-label={`Download PDF for ${a.url}`} onClick={() => { setFailure(null); downloadPdf(a.id).catch((e: Error) => setFailure(e.message)) }}><Download size={18} /></button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
