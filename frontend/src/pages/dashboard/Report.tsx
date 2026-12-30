import { lazy, Suspense, type ReactNode } from 'react'
import { Check, ExternalLink } from 'lucide-react'
import Clay from '../../components/Clay'
import { CheckList } from '../../components/AuditCards'
import { Badge, IssueCard, Ring } from '../../components/ui'
import { cardData, cardFor, status, type CardKey, type Row } from '../../lib/cards'
import { found, ms, num, plural, size } from '../../lib/format'
import RealVisitors from '../../components/RealVisitors'
import { verdict, whyMissing, type VitalKey } from '../../lib/vitals'
import type { Audit, Metrics, Recommendations, Resource } from '../../lib/types'

const SpeedChart = lazy(() => import('../../components/SpeedChart'))

const Rows = ({ items }: { items: Row[] }) => (
  <dl className="card divide-y divide-line px-5 py-2 sm:px-6">{items.map(([k, v]) => <div key={k} className="grid gap-0.5 py-3 sm:grid-cols-[210px_1fr] sm:gap-4"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>
)
const Part = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => <section><h3 className="mb-1 mt-8 font-display text-2xl font-normal">{title}</h3>{note && <p className="mb-3 max-w-2xl text-sm text-muted">{note}</p>}<div className="mt-3">{children}</div></section>
const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <div className="card overflow-x-auto" tabIndex={0} role="region" aria-label={head[0]}><table className="w-full text-left text-sm"><thead><tr className="border-b border-line">{head.map((h, i) => <th key={h} scope="col" className={`px-4 py-3 font-semibold ${i ? 'whitespace-nowrap' : ''}`}>{h}</th>)}</tr></thead>
    <tbody className="divide-y divide-line">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={`px-4 py-3 align-top ${j ? 'whitespace-nowrap tabular-nums' : 'min-w-[12rem] break-all'}`}>{c}</td>)}</tr>)}</tbody></table></div>
)

export function Plan({ plan }: { plan: Recommendations }) {
  if (!plan.phases.length) return <p className="card p-6">{plan.summary}</p>
  const tones = { 'Fix first': 'from-[#ffa6c4] to-[#ffdfe9]', 'Quick wins': 'from-[#ffd45c] to-[#fff1bd]', 'Plan next': 'from-[#93caff] to-[#dceeff]' } as Record<string, string>
  return (
    <div className="grid items-start gap-5 xl:grid-cols-3">
      {plan.phases.map((phase) => (
        <section key={phase.name} className={`rounded-pin bg-gradient-to-br p-4 ${tones[phase.name] ?? tones['Plan next']}`}>
          <div className="px-2 pb-4 pt-2"><h2 className="text-2xl">{phase.name}</h2><p className="mt-1 text-sm text-ink/80">{phase.note}</p></div>
          <ul className="space-y-3">{phase.items.map((i) => <li key={i.key} className="rounded-3xl bg-paper p-5 shadow-soft"><div className="mb-2 flex flex-wrap items-center gap-2"><Badge priority={i.priority} /><span className="text-xs text-muted">{cardFor(i.category === 'availability' ? 'health' : i.category).name} · {i.effort} fix</span></div><h3>{i.title}</h3><p className="mt-1 break-words text-sm text-muted">{i.solution}</p></li>)}</ul>
        </section>
      ))}
    </div>
  )
}

function LighthouseChecks({ audit, category }: { audit: Audit; category: string }) {
  const list = (audit.performance?.mobile.failed_checks ?? []).filter((c) => c.category === category)
  if (!list.length) return null
  return (
    <details className="card mt-5 p-6"><summary className="cursor-pointer font-semibold">What Lighthouse says ({list.length})</summary>
      <ul className="mt-4 space-y-4">{list.map((c) => <li key={c.id}><p className="font-medium">{c.title}{c.display && <span className="font-normal text-muted"> · {c.display}</span>}</p><p className="text-sm text-muted">{c.description}</p></li>)}</ul>
    </details>
  )
}

const VITALS: [VitalKey, string, string][] = [
  ['lcp_ms', 'Largest Contentful Paint (LCP)', 'When the main content appears'], ['cls', 'Cumulative Layout Shift (CLS)', 'How much the page jumps around'],
  ['fcp_ms', 'First Contentful Paint (FCP)', 'When anything appears'], ['tbt_ms', 'Total Blocking Time (TBT)', 'How long the page ignores taps while loading'], ['speed_index_ms', 'Speed Index', 'How fast the page fills in'],
]
function Vital({ m, name, device }: { m: Metrics; name: VitalKey; device: 'mobile' | 'desktop' }) {
  const value = m[name], v = verdict(name, value, device)
  if (!v) return <span className="block max-w-[15rem] whitespace-normal text-muted">Not measured<span className="block text-xs">{whyMissing(m, name)}</span></span>
  return <span className="inline-grid gap-1">{name === 'cls' ? num(value) : ms(value)}<span className={`w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${v.tone}`}>{v.label}</span></span>
}

function Speed({ audit }: { audit: Audit }) {
  const perf = audit.performance!
  const { mobile, desktop } = perf
  if (!mobile.available && !desktop.available) return <div className="card bg-gradient-to-br from-[#fff1bd] to-paper p-7 sm:p-9"><h3 className="font-display text-2xl font-normal">Speed was not measured</h3><p className="mt-2 max-w-xl">{mobile.error}</p><p className="mt-2 max-w-xl text-muted">We don’t estimate speed, so this part is left out of the overall score.</p></div>
  const chart = ([['Largest paint', 'lcp_ms'], ['First paint', 'fcp_ms'], ['Blocking', 'tbt_ms'], ['Speed Index', 'speed_index_ms']] as const).map(([name, k]) => ({ name, Phone: mobile[k], Computer: desktop[k] }))
  const files = (list: Resource[]) => list.map((r) => [<a key="u" className="hover:underline" href={r.url} target="_blank" rel="noreferrer nofollow">{r.url.replace(/^https?:\/\//, '').slice(0, 90)}</a>, r.type, size(r.bytes), ms(r.ms)])
  const res = audit.browser?.resources.mobile
  return (
    <>
      {([['Phone', mobile], ['Computer', desktop]] as const).map(([n, m]) => (m.error || m.note) && <p key={n} className="card mb-4 p-5"><span className="font-semibold">{n}:</span> {m.error} {m.note}</p>)}
      <div className="grid gap-4 sm:grid-cols-2">{([['Phone', mobile], ['Computer', desktop]] as const).map(([n, m]) => (
        <div key={n} className="card p-5"><h3 className="mb-4 text-lg">{n}</h3><div className="grid grid-cols-4 gap-2 text-center text-xs text-muted">{([['Speed', m.score], ['Access', m.accessibility_score], ['Practices', m.best_practices_score], ['SEO', m.seo_score]] as const).map(([l, s]) => <div key={l} className="grid justify-items-center gap-1.5"><Ring label={`${n} ${l}`} score={s} size={56} /><span>{l}</span></div>)}</div></div>
      ))}</div>
      <Part title="Phone and computer compared"><div className="card h-80 p-4 sm:p-6"><Suspense fallback={null}><SpeedChart rows={chart} names={['Phone', 'Computer']} /></Suspense></div></Part>
      <Part title="Speed measurements" note="Measured by Lighthouse in a real Chrome browser, once as a phone and once as a computer."><Table head={['Measurement', 'Phone', 'Computer']} rows={VITALS.map(([k, name, hint]) => [<span key="n" className="break-normal"><span className="font-medium">{name}</span><span className="block text-muted">{hint}</span></span>, <Vital key="m" m={mobile} name={k} device="mobile" />, <Vital key="d" m={desktop} name={k} device="desktop" />])} /></Part>
      <Part title="Real visitors" note="INP is how fast the page reacts to taps and clicks. A test run has no visitors, so it can only come from people who used the page."><RealVisitors audit={audit} /></Part>
      {res && <Part title="What the phone downloads" note={`${plural(res.count, 'file')}, ${size(res.bytes)} in total. ${res.third_party_count} come from other sites.`}>
        <ul className="card space-y-3 p-5 sm:p-6">{res.by_type.map((t) => <li key={t.type} className="grid grid-cols-[6rem_1fr_4.5rem] items-center gap-3 text-sm"><span>{t.type} <span className="text-muted">({t.count})</span></span><span className="h-3 overflow-hidden rounded-full bg-[#f3ebdf]"><span className="block h-full rounded-full bg-[#eab308]" style={{ width: `${res.bytes ? Math.max(1, (t.bytes / res.bytes) * 100) : 0}%` }} /></span><span className="text-right tabular-nums">{size(t.bytes)}</span></li>)}</ul>
        <div className="mt-5 space-y-5"><Table head={['Slowest files', 'Type', 'Size', 'Time']} rows={files(res.slowest.slice(0, 5))} /><Table head={['Largest files', 'Type', 'Size', 'Time']} rows={files(res.largest.slice(0, 5))} /></div>
      </Part>}
      <LighthouseChecks audit={audit} category="performance" /><LighthouseChecks audit={audit} category="best-practices" />
    </>
  )
}

function Details({ audit, card }: { audit: Audit; card: CardKey }) {
  const { availability: av, seo, performance: perf, site, links, browser, business: biz, content: text } = audit
  const noHtml = <p className="card p-6">{audit.seo_error ?? 'The page content was not available.'}</p>
  const old = <p className="card p-6">This audit was made before these checks existed. Measure the page again to see them.</p>

  if (card === 'health') return <Rows items={[['Website', av!.available ? 'Online' : 'Not available'], ['HTTP status', num(av!.status_code)], ['Response time', ms(av!.response_time_ms)], ['Final address', av!.final_url], ['Redirects', av!.redirects.length ? av!.redirects.map((r) => `${r.status} → ${r.to}`).join(', ') : 'None'], ...(av!.error ? [['Connection error', av!.error] as Row] : [])]} />

  if (card === 'performance') return <Speed audit={audit} />

  if (card === 'seo') return !seo ? noHtml : <>
    {seo.rendered && <p className="mb-4 rounded-2xl bg-[#ffe6d3] p-4 text-sm">This page is drawn by JavaScript, so we checked it the way a browser shows it. Only {seo.html_word_count} words are in the HTML itself.</p>}
    <Rows items={[['Page title', seo.title || 'Missing'], ['Meta description', seo.meta_description || 'Missing'], ['Main heading (H1)', seo.h1.join(' | ') || 'Missing'], ['Section headings (H2)', seo.h2.join(' | ') || 'Missing'], ['Canonical address', seo.canonical ?? 'Missing'], ['Robots meta', seo.robots_meta ?? 'Not set'], ['Social sharing tags', Object.keys(seo.open_graph).join(', ') || 'Missing'], ['Structured data', found(seo.structured_data)], ['Images without alt text', `${seo.images_missing_alt} of ${seo.images_total}`], ['Links', `${seo.internal_links} internal, ${seo.external_links} external`], ['robots.txt', found(site?.robots_txt)], ['XML sitemap', site?.sitemap_url ?? found(site?.sitemap_xml)]]} />
    {seo.truncated && <p className="mt-3 text-sm text-muted">This page is very large, so only the first part was read.</p>}
    {links && <Part title="Links" note={`We followed ${links.checked} of the ${links.internal_total + links.external_total} different links on this page. ${links.redirected} redirect. ${links.unverified} could not be checked, often because the other site turns automated visitors away.`}>
      {links.broken.length ? <Table head={['Broken link', 'Link text', 'Result']} rows={links.broken.map((b) => [b.url, b.text || '(no text)', b.status ?? 'No such domain'])} /> : <p className="card flex items-center gap-3 p-5"><Check size={19} className="shrink-0 text-[#2c7557]" />{links.checked ? 'None of the links we followed is broken.' : 'There were no links to follow.'}</p>}</Part>}
    <LighthouseChecks audit={audit} category="seo" />
  </>

  if (card === 'mobile') {
    const shots = browser?.screenshots
    return <div className="grid items-start gap-6 lg:grid-cols-[1fr_auto]">
      <div className="min-w-0">{browser?.layout ? <Table head={['Screen', 'Width', 'Fits', 'Text under 12 px', 'Tiny buttons']} rows={browser.layout.sizes.map((s) => [s.label, `${s.width} px`, s.overflow > 5 ? `Sticks out ${s.overflow} px` : 'Yes', s.small_text_share == null ? '–' : `${s.small_text_share}%`, `${s.tiny_targets} of ${s.targets}`])} /> : <p className="card p-6">{browser ? browser.error ?? 'The layout could not be tested.' : 'This audit was made before layout testing existed. Measure the page again to see it.'}</p>}
        <div className="mt-5"><Rows items={[['Viewport tag', seo ? seo.viewport ?? 'Missing' : 'Not measured'], ['Phone speed score', num(perf!.mobile.score)], ['Tap targets (Lighthouse)', perf!.mobile.tap_target_passed == null ? 'Not measured' : perf!.mobile.tap_target_passed ? 'Large enough' : 'Problems reported'], ['Images with several sizes', seo ? String(seo.responsive_signals.srcset_images) : 'Not measured']]} /></div></div>
      {shots?.mobile && <figure className="mx-auto w-56"><div className="overflow-hidden rounded-[2rem] border-[7px] border-ink bg-ink shadow-lift"><img src={shots.mobile} alt="The page as our test phone saw it" className="block w-full rounded-[1.5rem]" /></div><figcaption className="mt-3 text-center text-sm text-muted">What our test phone saw</figcaption></figure>}
    </div>
  }

  if (card === 'security') return <>
    <Rows items={[['HTTPS', av!.https ? 'Yes' : 'No'], ['HTTP visitors sent to HTTPS', site?.http_redirects == null ? 'Not measured' : site.http_redirects ? 'Yes' : 'No'], ['Certificate', site?.tls ? `${site.tls.issuer ?? 'Valid'}, expires ${new Date(site.tls.expires).toLocaleDateString([], { dateStyle: 'medium' })}` : 'Not measured'], ['Encryption', site?.tls?.protocol?.replace('TLSv', 'TLS ') ?? 'Not measured'], ['Insecure resources', !seo ? 'Not measured' : seo.insecure_resources == null ? 'Does not apply' : String(seo.insecure_resources)], ['Best practices score (Lighthouse)', num(perf!.mobile.best_practices_score)]]} />
    {site?.headers && <Part title="Security headers"><Rows items={Object.entries(site.headers).map(([k, v]): Row => [k, v ?? 'Not set'])} /></Part>}
    {site?.cookies && <Part title="Cookies" note="Cookies set with the first response. We record names and settings, never their values.">{site.cookies.length ? <Table head={['Cookie', 'Secure', 'HttpOnly', 'SameSite']} rows={site.cookies.map((c) => [c.name, c.secure ? 'Yes' : 'No', c.http_only ? 'Yes' : 'No', c.same_site ? 'Set' : 'Not set'])} /> : <p className="card p-5">No cookies were set.</p>}</Part>}
    {!!seo?.script_hosts?.length && <Part title="Outside scripts" note="These sites supply scripts that run on this page."><ul className="flex flex-wrap gap-2">{seo.script_hosts.map((h) => <li key={h} className="break-all rounded-full bg-[#d8f7e7] px-4 py-1.5 text-sm">{h}</li>)}</ul></Part>}
    <p className="mt-5 text-sm text-muted">This checks basic settings only. It is not a penetration test.</p>
  </>

  if (card === 'accessibility') return <>
    {!seo ? noHtml : <Rows items={[['Lighthouse score', num(perf!.mobile.accessibility_score)], ['Page language', seo.lang ?? 'Missing'], ['Images without alt text', `${seo.images_missing_alt} of ${seo.images_total}`], ['Form fields without a label', `${seo.form_fields_unlabelled} of ${seo.form_fields}`], ['Links without a name', `${seo.links_unnamed} of ${seo.links_total}`]]} />}
    {browser?.axe && <Part title="axe-core results" note={`${browser.axe.passes} rules passed. ${browser.axe.incomplete} need a person to decide.`}>{browser.axe.violations.length ? <Table head={['Problem', 'Impact', 'Places']} rows={browser.axe.violations.map((v) => [<span key="v" className="break-words"><span className="font-medium">{v.help}</span><code className="mt-1 block break-all text-xs text-muted">First one: {v.target}</code></span>, v.impact, v.count])} /> : <p className="card p-5">axe-core found no problems.</p>}</Part>}
    <LighthouseChecks audit={audit} category="accessibility" />
    <p className="mt-5 text-sm text-muted">Automated checks catch only some accessibility problems. Test with a keyboard and a screen reader too.</p>
  </>

  if (card === 'business') return !seo ? noHtml : !biz ? old : <>
    <Rows items={[['Headline', biz.headline || 'Missing'], ['Calls to action', biz.ctas.join(', ') || 'None recognised'], ['Email', biz.emails.join(', ') || 'Not found'], ['Phone', [...new Set([...biz.phone_links, ...biz.phones_in_text])].join(', ') || 'Not found'], ['Postal address', biz.address ? 'Found' : 'Not found'], ['Map', biz.map ? 'Found' : 'Not found'], ['Forms', biz.forms ? `${biz.forms}, the longest with ${plural(biz.largest_form, 'field')}` : 'None'], ['Trust signals', biz.proof.join(', ') || 'None recognised']]} />
    <Part title="Useful pages and profiles"><ul className="flex flex-wrap gap-2">{([['Contact', biz.contact_page], ['Privacy', biz.privacy_page], ['Terms', biz.terms_page], ['About', biz.about_page], ...biz.social.map((s) => [s.name, s.url])] as [string, string | null][]).map(([n, u]) => <li key={n}>{u && /^https?:/.test(u) ? <a className="inline-flex items-center gap-1.5 rounded-full bg-[#ffddd5] px-4 py-1.5 text-sm font-medium hover:underline" href={u} target="_blank" rel="noreferrer nofollow">{n}<ExternalLink size={13} aria-hidden="true" /></a> : <span className="inline-block rounded-full border border-line px-4 py-1.5 text-sm text-muted">{n}: not found</span>}</li>)}</ul></Part>
    <p className="mt-5 text-sm text-muted">Found by looking for common words and links on this one page. Something phrased unusually, or shown on another page, can be missed.</p>
  </>

  return !seo ? noHtml : !text ? old : <>
    <Rows items={[['Words visitors see', String(text.word_count)], ['Reading time', `${text.reading_minutes} min`], ['Reading ease (Flesch)', text.readability ? `${text.readability.reading_ease} out of 100` : text.english ? 'Too little running text to judge' : 'Only measured for English'], ['Words per sentence', num(text.readability?.words_per_sentence)], ['Very long paragraphs', String(text.long_paragraphs)], ['Images and videos', String(text.media)]]} />
    {text.keywords.length > 0 && <Part title="Most used words" note="The share of all words on the page."><ul className="card space-y-3 p-5 sm:p-6">{text.keywords.map((k) => <li key={k.term} className="grid grid-cols-[minmax(6rem,10rem)_1fr_5.5rem] items-center gap-3 text-sm"><span className="break-words">{k.term}</span><span className="h-3 overflow-hidden rounded-full bg-[#f3ebdf]"><span className="block h-full rounded-full bg-[#12858c]" style={{ width: `${(k.count / text.keywords[0].count) * 100}%` }} /></span><span className="text-right tabular-nums">{k.count}× · {k.density}%</span></li>)}</ul></Part>}
    {text.outline.length > 0 && <Part title="Heading outline"><ol className="card space-y-1.5 p-5 text-sm sm:p-6">{text.outline.map((h, i) => <li key={i} className="flex gap-2.5 break-words" style={{ paddingLeft: `${(h.level - 1) * 0.9}rem` }}><span className="shrink-0 font-semibold text-[#0f6d73]">H{h.level}</span><span className="min-w-0">{h.text || '(empty)'}</span></li>)}</ol></Part>}
  </>
}

/** The complete report for one card. */
export default function Report({ audit, card }: { audit: Audit; card: CardKey }) {
  const info = cardFor(card)
  const { score, issues, summary, results } = cardData(audit, card)
  const own = card === 'health' ? issues.filter((i) => i.category === 'availability') : issues
  const unmeasured = score == null && !results.some((r) => r.status !== 'no_data')
  return (
    <div>
      <section className={`flex flex-wrap items-center gap-5 rounded-[2.25rem] bg-gradient-to-br ${info.tone} p-6 shadow-soft sm:p-8`}>
        <Clay name={card} color={info.solid} size={92} />
        <div className="min-w-[14rem] flex-1"><h2 className="text-3xl sm:text-4xl">{info.name}</h2><p className="mt-1.5 max-w-xl text-ink/80">{summary}</p></div>
        <div className="grid justify-items-center gap-1.5"><div className="rounded-full bg-white/80 p-2"><Ring label={`${info.name} score`} score={score} size={96} /></div><span className="text-sm font-semibold">{status(score)}</span></div>
      </section>
      <div className="mt-6"><Details audit={audit} card={card} /></div>
      <Part title={own.length ? `${own.length} to fix` : unmeasured ? 'Not enough data' : 'Nothing to fix'}>
        {own.length ? <div className="space-y-4">{own.map((i) => <IssueCard key={i.key} issue={i} />)}</div> : <p className="card p-6 text-muted">{unmeasured ? 'Too little could be measured here to say whether anything needs fixing.' : 'The checks that ran found no problems here.'}</p>}
      </Part>
      {results.length > 0 && <Part title="Every check"><div className="card p-5 sm:columns-2 sm:p-6"><CheckList audit={audit} card={card} /></div></Part>}
    </div>
  )
}
