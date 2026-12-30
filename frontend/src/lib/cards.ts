import { ms, num, plural, size } from './format'
import type { Audit, CheckResult, Issue } from './types'

export type CardKey = 'health' | 'seo' | 'performance' | 'mobile' | 'security' | 'accessibility' | 'business' | 'content'
export type Row = [label: string, value: string]

/** `tone` is the card's gradient, `solid` its strong colour for charts, dots and icons. */
export const CARDS: { key: CardKey; name: string; blurb: string; tone: string; solid: string; checks: string[] }[] = [
  { key: 'health', name: 'Website Health', blurb: 'Is the site up, how fast does it answer, and how does it do overall?', tone: 'from-[#cbb6ff] to-[#efe6ff]', solid: '#6d4fd0', checks: ['Online or down', 'HTTP status and redirects', 'Server response time', 'Overall score from all seven areas'] },
  { key: 'seo', name: 'SEO Intelligence', blurb: 'Can people find this page through search?', tone: 'from-[#ffbf94] to-[#ffe6d3]', solid: '#e2702a', checks: ['Title, description and headings', 'Canonical, robots.txt and sitemap', 'Broken links', 'Social sharing tags'] },
  { key: 'performance', name: 'Performance', blurb: 'How fast does it load on a phone and on a computer?', tone: 'from-[#ffd45c] to-[#fff1bd]', solid: '#dd9500', checks: ['Lighthouse on phone and computer', 'Largest paint, layout shift, blocking', 'Heaviest and slowest files', 'Image sizes'] },
  { key: 'mobile', name: 'Mobile Responsiveness', blurb: 'Does it fit small screens and thumbs?', tone: 'from-[#93caff] to-[#dceeff]', solid: '#2f7fd0', checks: ['Real layout at 360, 390 and 768 pixels', 'Sideways scrolling', 'Text size', 'Button and link size'] },
  { key: 'security', name: 'Security', blurb: 'Are visitors protected by the basics?', tone: 'from-[#8adfb9] to-[#d8f7e7]', solid: '#1f9565', checks: ['HTTPS and certificate', 'Security headers', 'Cookie settings', 'Insecure and outside scripts'] },
  { key: 'accessibility', name: 'Accessibility', blurb: 'Can everyone use it, also with a screen reader?', tone: 'from-[#ffa6c4] to-[#ffdfe9]', solid: '#d43f77', checks: ['axe-core rules for WCAG A and AA', 'Alt text', 'Form labels and link names', 'Colour contrast'] },
  { key: 'business', name: 'Business Analysis', blurb: 'Does it build trust and tell visitors what to do next?', tone: 'from-[#ff9f8c] to-[#ffddd5]', solid: '#d64a34', checks: ['Calls to action', 'Contact details and forms', 'Reviews and other trust signals', 'Privacy, about and social links'] },
  { key: 'content', name: 'Content Analysis', blurb: 'Is the text clear, easy to read and about one thing?', tone: 'from-[#83dbde] to-[#d6f5f5]', solid: '#12858c', checks: ['Reading ease', 'Most used words', 'Headings and paragraph length', 'Title and topic match'] },
]
export const cardFor = (key: CardKey) => CARDS.find((c) => c.key === key)!

export interface CardData { score: number | null; issues: Issue[]; results: CheckResult[]; stats: Row[]; facts: Row[]; summary: string; missing: string | null }

const METADATA = ['no-title', 'no-description', 'no-canonical', 'open-graph', 'no-structured-data']
const yes = (v: boolean | null | undefined, good = 'Yes', bad = 'No') => (v == null ? '–' : v ? good : bad)
const dash = (v: number | string | null | undefined) => (v == null ? '–' : String(v))
const state = (audit: Audit, key: string, good: string, bad: string) => {
  const r = audit.results?.find((x) => x.key === key)
  return !r || r.status === 'no_data' ? '–' : r.status === 'passed' ? good : bad
}

/** Everything a card shows, taken from the audit. A dash means it was not measured. */
export function cardData(audit: Audit, key: CardKey): CardData {
  const { availability: av, seo, performance: perf, site, links, browser, business: biz, content: text, scores } = audit
  const all = audit.issues ?? []
  const category = key === 'health' ? 'availability' : key
  const issues = key === 'health' ? all : all.filter((i) => i.category === category)
  const results = (audit.results ?? []).filter((r) => r.category === category)
  const score = key === 'health' ? scores?.overall : scores?.[key]
  const mobile = perf?.mobile, desktop = perf?.desktop, phone = browser?.layout?.sizes[1]
  const headers = site?.headers ? Object.values(site.headers) : null
  let stats: Row[] = [], facts: Row[] = [], missing: string | null = null

  if (key === 'health') {
    stats = [['Status', av ? (av.available ? 'Online' : 'Down') : '–'], ['Answered in', av?.response_time_ms == null ? '–' : ms(av.response_time_ms)], ['Checks passed', audit.checks ? `${audit.checks.passed}/${audit.checks.passed + audit.checks.failed}` : '–']]
    facts = CARDS.slice(1).map((c) => [c.name, dash(scores?.[c.key as Exclude<CardKey, 'health'>])])
    facts.push(['HTTP status', dash(av?.status_code)], ['Redirects', dash(av?.redirects.length)])
  } else if (key === 'seo') {
    stats = [['Missing tags', seo ? String(all.filter((i) => METADATA.includes(i.key)).length) : '–'], ['Broken links', dash(links?.broken.length)], ['Links checked', dash(links?.checked)]]
    if (seo) facts = [['Title', seo.title || 'Missing'], ['Description', seo.meta_description || 'Missing'], ['Main heading', seo.h1[0] || 'Missing'], ['Canonical', seo.canonical ? 'Set' : 'Missing'], ['Sitemap', yes(site?.sitemap_xml, 'Found', 'Missing')], ['robots.txt', yes(site?.robots_txt, 'Found', 'Missing')], ['Images without alt text', `${seo.images_missing_alt} of ${seo.images_total}`]]
    else missing = audit.seo_error ?? null
  } else if (key === 'performance') {
    stats = [['Phone', dash(mobile?.score)], ['Computer', dash(desktop?.score)], ['Page weight', browser?.resources.mobile ? size(browser.resources.mobile.bytes) : '–']]
    const slow = browser?.resources.mobile?.slowest[0]
    if (mobile?.available || desktop?.available) facts = [['Largest paint (LCP)', `${ms(mobile?.lcp_ms)} / ${ms(desktop?.lcp_ms)}`], ['Layout shift (CLS)', `${num(mobile?.cls)} / ${num(desktop?.cls)}`], ['First paint (FCP)', `${ms(mobile?.fcp_ms)} / ${ms(desktop?.fcp_ms)}`], ['Blocking time (TBT)', `${ms(mobile?.tbt_ms)} / ${ms(desktop?.tbt_ms)}`], ['Speed Index', `${ms(mobile?.speed_index_ms)} / ${ms(desktop?.speed_index_ms)}`], ['Real visitors (INP)', mobile?.inp_ms == null && desktop?.inp_ms == null ? 'Field data unavailable' : `${ms(mobile?.inp_ms)} / ${ms(desktop?.inp_ms)}`], ...(slow ? [['Slowest file', `${slow.url.split('/').pop()?.split('?')[0] || 'the page itself'} (${ms(slow.ms)})`] as Row] : [])]
    else missing = mobile?.error ?? null
  } else if (key === 'mobile') {
    stats = [['Phone speed', dash(mobile?.score)], ['Fits the screen', phone ? yes(phone.overflow <= 5) : '–'], ['Tiny buttons', dash(phone?.tiny_targets)]]
    facts = [['Set up for phones', state(audit, 'viewport', 'Yes', 'No')], ...(browser?.layout?.sizes ?? []).map((s): Row => [`${s.label}, ${s.width} px`, s.overflow > 5 ? `Sticks out by ${s.overflow} px` : 'Fits']), ['Text under 12 px', phone?.small_text_share == null ? '–' : `${phone.small_text_share}%`]]
    if (!browser?.layout) missing = browser?.error ?? mobile?.error ?? null
  } else if (key === 'security') {
    stats = [['HTTPS', yes(av?.available ? av.https : null, 'On', 'Off')], ['Headers set', headers ? `${headers.filter(Boolean).length} of ${headers.length}` : '–'], ['Certificate', site?.tls ? plural(site.tls.days_left, 'day') : '–']]
    facts = [['Certificate', site?.tls ? `${site.tls.issuer ?? 'Valid'}, ${plural(site.tls.days_left, 'day')} left` : '–'], ['HTTP goes to HTTPS', yes(site?.http_redirects)], ['Insecure resources', dash(seo?.insecure_resources)], ['Cookies', site?.cookies ? String(site.cookies.length) : '–'], ['Outside script sources', dash(seo?.script_hosts?.length)]]
  } else if (key === 'accessibility') {
    stats = [['axe-core problems', dash(browser?.axe?.violations.length)], ['No alt text', dash(seo?.images_missing_alt)], ['No label', dash(seo?.form_fields_unlabelled)]]
    facts = [['Lighthouse score', dash(mobile?.accessibility_score)], ['axe-core rules passed', dash(browser?.axe?.passes)], ['Needs a human look', dash(browser?.axe?.incomplete)], ['Page language', seo ? seo.lang ?? 'Missing' : '–'], ['Links without a name', dash(seo?.links_unnamed)]]
  } else if (key === 'business') {
    const ways = biz && [biz.emails.length, biz.phone_links.length || biz.phones_in_text.length, biz.forms, biz.contact_page].filter(Boolean).length
    stats = [['Calls to action', dash(biz?.cta_count)], ['Ways to get in touch', dash(ways)], ['Trust signals', dash(biz?.proof.length)]]
    if (biz) facts = [['Headline', biz.headline || 'Missing'], ['Call to action', biz.ctas[0] ?? 'None recognised'], ['Contact page', biz.contact_page ? 'Linked' : 'Not found'], ['Privacy policy', biz.privacy_page ? 'Linked' : 'Not found'], ['Social profiles', biz.social.map((s) => s.name).join(', ') || 'None'], ['Trust signals', biz.proof.join(', ') || 'None recognised']]
  } else {
    const ease = text?.readability?.reading_ease
    stats = [['Words', dash(text?.word_count)], ['Reading ease', dash(ease)], ['Reading time', text ? `${text.reading_minutes} min` : '–']]
    if (text) facts = [['Most used', text.keywords.slice(0, 4).map((k) => k.term).join(', ') || '–'], ['Words per sentence', dash(text.readability?.words_per_sentence)], ['Headings', String(text.headings)], ['Images and videos', String(text.media)], ['Language', text.language ?? 'Not declared']]
  }
  const failed = results.filter((r) => r.status === 'failed').length, passed = results.filter((r) => r.status === 'passed').length
  const unmeasured = results.filter((r) => r.status === 'no_data').length
  const summary = key === 'health' ? audit.recommendations?.summary ?? ''
    : !passed && !failed ? missing ?? 'Nothing here could be measured.'
      : `${passed} of ${plural(passed + failed, 'completed check')} passed.${unmeasured ? ` ${unmeasured} could not be measured and ${unmeasured === 1 ? 'does' : 'do'} not count.` : ''}${issues[0] ? ` Most important: ${issues[0].title.toLowerCase().replace(/\b(https?|h1|h2|seo|css|javascript|xml|url)\b/g, (w) => (w === 'javascript' ? 'JavaScript' : w.toUpperCase()))}.` : ' Nothing to fix.'}`
  return { score: score ?? null, issues, results, stats, facts, summary, missing }
}

export const status = (score: number | null) => (score == null ? 'Not measured' : score >= 90 ? 'Excellent' : score >= 75 ? 'Good' : score >= 50 ? 'Needs work' : 'Poor')
