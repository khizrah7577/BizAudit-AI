import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Search } from 'lucide-react'
import { startAudit } from '../lib/api'

export function validateUrl(raw: string): string | null {
  const value = raw.trim()
  if (!value) return 'Enter your website address.'
  try {
    const u = new URL(value.includes('://') ? value : `https://${value}`)
    if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.') || /\s/.test(value)) return 'Enter a valid public website address.'
  } catch { return 'Enter a valid public website address.' }
  return null
}

export default function UrlForm() {
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  async function submit(e: FormEvent) {
    e.preventDefault()
    const invalid = validateUrl(url)
    if (invalid) return setError(invalid)
    setBusy(true)
    setError(null)
    try {
      const audit = await startAudit(url.trim())
      navigate(`/dashboard/audits/${audit.id}`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="w-full max-w-xl">
      <div className="glass flex flex-col gap-2 p-2 sm:flex-row">
        <input className="input border-transparent" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourwebsite.com" aria-label="Website URL" inputMode="url" autoComplete="url" />
        <button className="btn-primary shrink-0" disabled={busy}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />} Analyze Website
        </button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-rose-400">{error}</p>}
    </form>
  )
}
