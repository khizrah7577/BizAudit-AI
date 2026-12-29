import { getHealth } from '../../lib/api'
import { supabase, useUser } from '../../lib/auth'
import { ErrorState, Loading, PageTitle } from '../../components/ui'
import { useAsync } from '../../lib/useAsync'
import { Link } from 'react-router-dom'

const NAMES: Record<string, string> = { pagespeed: 'Google PageSpeed', rules: 'Audit rules', database: 'Database storage', auth: 'Sign-in', n8n: 'n8n notifications', insights: 'Optional AI notes' }

export function Settings() {
  const email = useUser()
  const { data, error, retry } = useAsync(getHealth)
  return (
    <div className="space-y-5">
      <PageTitle title="Settings" />
      <div className="card p-6">
        <h3 className="mb-2 text-lg">Account</h3>
        {email ? <><p>Signed in as {email}</p><button className="btn-ghost mt-3" onClick={() => supabase?.auth.signOut()}>Sign out</button></> : <p>You are using guest mode. <Link className="link" to="/login">Sign in</Link></p>}
      </div>
      {error ? <ErrorState message={error} onRetry={retry} /> : !data ? <Loading /> : (
        <div className="card p-6"><h3 className="mb-3 text-lg">Server features</h3>{Object.entries(data.features).map(([k, on]) => <p key={k} className="flex justify-between py-1"><span>{NAMES[k] ?? k}</span><span className={on ? 'font-semibold text-[#2c7557]' : 'text-muted'}>{on ? 'On' : 'Off'}</span></p>)}</div>
      )}
    </div>
  )
}

const FAQ = [
  ['Why is a score unavailable?', 'Google PageSpeed may not be configured, may have timed out, or the site could not be loaded. We never estimate missing values.'],
  ['Who writes the recommendations?', 'Fixed rules do. Each one looks at a measured fact about your page and has its own explanation and fix. No AI service is involved.'],
  ['How is the overall score calculated?', 'Performance counts for 30%, SEO for 25%, and mobile, accessibility and security for 15% each. Parts that could not be measured are left out. With less than half of the weight available, there is no overall score.'],
  ['Why was my address rejected?', 'Only public websites on ports 80 and 443 can be audited. Local and private network addresses are blocked.'],
  ['Does the audit crawl my whole site?', 'No. It checks the one page you submit.'],
]

export function Help() {
  return <div className="space-y-4"><PageTitle title="Help" />{FAQ.map(([q, a]) => <div key={q} className="card p-6"><h3 className="mb-1 text-lg">{q}</h3><p className="text-muted">{a}</p></div>)}</div>
}
