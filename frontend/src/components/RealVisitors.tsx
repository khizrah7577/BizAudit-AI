import { useState } from 'react'
import { apiBase } from '../lib/api'
import { ms, num } from '../lib/format'
import { verdict, type VitalKey } from '../lib/vitals'
import type { Audit, Field } from '../lib/types'

const ROWS: [VitalKey & keyof Field, string][] = [['inp_ms', 'Interaction to Next Paint (INP)'], ['lcp_ms', 'Largest Contentful Paint (LCP)'], ['cls', 'Cumulative Layout Shift (CLS)']]

function Cell({ field, name, device }: { field: Field | null | undefined; name: VitalKey & keyof Field; device: 'mobile' | 'desktop' }) {
  const found = field?.[name]
  if (!found || typeof found === 'number') return <span className="text-muted">Field data unavailable</span>
  if (found.value == null) return <span className="text-muted">Field data unavailable{found.visits > 0 && <span className="block text-xs">{found.visits} of {field!.needed} visits so far</span>}</span>
  const v = verdict(name, found.value, device)
  return <span className="inline-grid gap-1"><span>{name === 'cls' ? num(found.value) : ms(found.value)}</span>{v && <span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${v.tone}`}>{v.label}</span>}<span className="text-xs text-muted">{found.visits} visits</span></span>
}

/** Field data: what people who opened the page experienced. Never filled in from a test run. */
export default function RealVisitors({ audit }: { audit: Audit }) {
  const [copied, setCopied] = useState(false)
  const { mobile, desktop } = audit.performance!
  const snippet = `<script defer src="${location.origin}/vitals.js"${apiBase ? ` data-api="${apiBase}"` : ''}></script>`
  const copy = () => navigator.clipboard.writeText(snippet).then(() => setCopied(true)).catch(() => setCopied(false))
  return (
    <div className="card p-5 sm:p-6">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Real visitor measurements"><table className="w-full text-left text-sm">
        <thead><tr className="border-b border-line">{['Measurement', 'Phone', 'Computer'].map((h) => <th key={h} scope="col" className="py-3 pr-4 font-semibold">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{ROWS.map(([key, label]) => <tr key={key}><td className="py-3 pr-4 align-top font-medium">{label}</td><td className="py-3 pr-4 align-top"><Cell field={mobile.field} name={key} device="mobile" /></td><td className="py-3 pr-4 align-top"><Cell field={desktop.field} name={key} device="desktop" /></td></tr>)}</tbody>
      </table></div>
      <details className="mt-4"><summary className="cursor-pointer font-semibold">Measure real visitors on this page</summary>
        <p className="mt-3 max-w-2xl text-sm text-muted">If this is your website, add the line below before the closing <code>&lt;/head&gt;</code> tag. Results appear in audits made after {mobile.field?.needed ?? 10} visits per device. It sends the three numbers above, the page address and the screen size (phone or computer). It sets no cookies and skips visitors who asked not to be tracked. Mention it in your privacy policy.</p>
        <pre className="mt-3 overflow-x-auto rounded-2xl bg-ink p-4 text-xs text-white"><code>{snippet}</code></pre>
        <button type="button" className="btn-ghost mt-3" onClick={copy}>{copied ? 'Copied' : 'Copy the line'}</button>
      </details>
    </div>
  )
}
