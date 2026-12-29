import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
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
      <div className="glass flex flex-col gap-2 rounded-[1.9rem] p-2 sm:flex-row">
        <input className="min-w-0 flex-1 rounded-full bg-transparent px-5 py-3.5 text-base placeholder:text-muted/80" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourwebsite.com" aria-label="Website address" aria-invalid={!!error} aria-describedby={error ? 'url-error' : undefined} inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} />
        <button className="btn-primary !px-7 !py-3.5" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{busy ? 'Starting' : 'Audit my site'}</button>
      </div>
      {error && <p id="url-error" role="alert" className="ml-5 mt-3 text-sm font-medium text-[#a8323f]">{error}</p>}
    </form>
  )
}
