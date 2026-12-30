import { getHealth } from '../../lib/api'
import { supabase, useUser } from '../../lib/auth'
import { ErrorState, Loading, PageTitle } from '../../components/ui'
import { useAsync } from '../../lib/useAsync'
import { Link } from 'react-router-dom'

const NAMES: Record<string, string> = { lab: 'Speed, phone and accessibility tests', rules: 'Audit rules', pagespeed: 'Google PageSpeed (optional backup)', database: 'Database storage', auth: 'Sign-in', n8n: 'n8n notifications (optional)', insights: 'AI notes (optional)' }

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
  ['Why is a score unavailable?', 'The page may have taken too long, blocked our test browser or failed to load. The report says which. We never estimate missing values.'],
  ['Who writes the recommendations?', 'Fixed rules do. Each one looks at a measured fact about your page and has its own explanation and fix. If the owner of this site switches on AI notes, they appear in a separate box and never change a score or a fix.'],
  ['How is the overall score calculated?', 'Performance counts for 25%, SEO for 20%, mobile, accessibility and security for 15% each, and business and content for 5% each. Parts that could not be measured are left out. With less than half of the weight available, there is no overall score.'],
  ['Why was my address rejected?', 'Only public websites on ports 80 and 443 can be audited. Local and private network addresses are blocked.'],
  ['Why do two audits of the same page differ a little?', 'Speed depends on the network and on how busy the site is at that moment. Differences of a few points are normal. An audit you repeat within 10 minutes reuses the first result unless you choose “Measure again”.'],
  ['Does the audit crawl my whole site?', 'No. It checks the one page you submit and follows up to 30 of its links to see whether they work.'],
]

export function Help() {
  return <div className="space-y-4"><PageTitle title="Help" />{FAQ.map(([q, a]) => <div key={q} className="card p-6"><h3 className="mb-1 text-lg">{q}</h3><p className="text-muted">{a}</p></div>)}</div>
}
