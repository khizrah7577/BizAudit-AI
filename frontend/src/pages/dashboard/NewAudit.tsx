import UrlForm from '../../components/UrlForm'

export default function NewAudit() {
  return (
    <div>
      <h1 className="text-2xl">New Audit</h1>
      <p className="mb-6 mt-1 text-slate-400">Enter a public website you own or have permission to test. A full audit can take a minute or two.</p>
      <UrlForm />
    </div>
  )
}
