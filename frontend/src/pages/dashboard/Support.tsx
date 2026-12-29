import { getHealth } from '../../lib/api'
import { supabase, useUser } from '../../lib/auth'
import { ErrorState, Loading } from '../../components/ui'
import { useAsync } from '../../lib/useAsync'
import { Link } from 'react-router-dom'

const NAMES: Record<string, string> = { pagespeed: 'Google PageSpeed', ai: 'AI recommendations', database: 'Database storage', auth: 'Sign-in', n8n: 'n8n notifications' }

export function Settings() {
  const email = useUser()
  const { data, error, retry } = useAsync(getHealth)
  return (
    <div className="space-y-5">
      <h1 className="text-2xl">Settings</h1>
      <div className="glass p-5 text-sm">
        <h3 className="mb-2">Account</h3>
        {email ? <><p>Signed in as {email}</p><button className="btn-ghost mt-3" onClick={() => supabase?.auth.signOut()}>Sign out</button></> : <p>You are using guest mode. <Link className="text-cyanx" to="/login">Sign in</Link></p>}
      </div>
      {error ? <ErrorState message={error} onRetry={retry} /> : !data ? <Loading /> : (
        <div className="glass p-5 text-sm"><h3 className="mb-3">Server features</h3>{Object.entries(data.features).map(([k, on]) => <p key={k} className="flex justify-between py-1"><span>{NAMES[k] ?? k}</span><span className={on ? 'text-emerald-400' : 'text-slate-500'}>{on ? 'Configured' : 'Not configured'}</span></p>)}</div>
      )}
    </div>
  )
}

const FAQ = [
  ['Why is a score unavailable?', 'Google PageSpeed may not be configured, may have timed out, or the site could not be loaded. We never estimate missing values.'],
  ['Why was my address rejected?', 'Only public websites on ports 80 and 443 can be audited. Local and private network addresses are blocked.'],
  ['Does the audit crawl my whole site?', 'No. It checks the one page you submit.'],
]

export function Help() {
  return <div className="space-y-4"><h1 className="text-2xl">Help & Support</h1>{FAQ.map(([q, a]) => <div key={q} className="glass p-5"><h3 className="mb-1 text-base">{q}</h3><p className="text-sm text-slate-400">{a}</p></div>)}</div>
}
