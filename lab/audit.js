import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import puppeteer from 'puppeteer-core'
import lighthouse from 'lighthouse'
import desktopConfig from 'lighthouse/core/config/desktop-config.js'
import { startProxy } from './proxy.js'
import { inspectLayout } from './layout.js'

const require = createRequire(import.meta.url)
const HTML_LIMIT = 1_500_000
const LOCAL_BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/usr/bin/chromium-browser', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]

async function browserOptions() {
  if (process.env.VERCEL) {
    const { default: chromium } = await import('@sparticuz/chromium')
    // Not chromium.args: its software WebGL in the main process adds seconds of blocking time that the page did
    // not cause, and it also turns off web security, which must stay on for pages we don't know.
    return { executablePath: await chromium.executablePath(), args: ['--no-sandbox', '--no-zygote', '--disable-dev-shm-usage', '--disable-gpu', '--hide-scrollbars', '--mute-audio'], headless: 'shell' }
  }
  const executablePath = process.env.CHROME_PATH || LOCAL_BROWSERS.find((p) => existsSync(p))
  if (!executablePath) throw new Error('No Chrome or Edge was found. Install one, or set CHROME_PATH.')
  return { executablePath, args: process.env.CHROME_NO_SANDBOX === '1' ? ['--no-sandbox'] : [], headless: true }
}

const KEEP = ['score', 'title', 'description', 'displayValue', 'scoreDisplayMode', 'numericValue', 'errorMessage']

/** Only the parts the backend uses; a full report is several megabytes. */
function trim(lhr) {
  const audits = {}
  for (const [id, audit] of Object.entries(lhr.audits)) audits[id] = Object.fromEntries(KEEP.filter((k) => audit[k] !== undefined).map((k) => [k, audit[k]]))
  const categories = {}
  for (const [id, c] of Object.entries(lhr.categories)) categories[id] = { score: c.score, auditRefs: c.auditRefs.map(({ id, group }) => ({ id, group })) }
  return { lighthouseVersion: lhr.lighthouseVersion, categories, audits, runtimeError: lhr.runtimeError ?? null }
}

const TEXT = /^(text\/|application\/(javascript|x-javascript|json|xml|manifest\+json|xhtml\+xml|ld\+json)|image\/svg\+xml)/

/** Which addresses arrived with a Content-Encoding, from the browser's own network log. */
export function encodings(devtoolsLog) {
  const found = new Map()
  for (const { method, params } of devtoolsLog ?? []) {
    if (method !== 'Network.responseReceived') continue
    const header = Object.entries(params.response.headers ?? {}).find(([name]) => name.toLowerCase() === 'content-encoding')
    found.set(params.response.url, header ? header[1] : '')
  }
  return found
}

/**
 * Lighthouse 13 only looks at the main document, so every text file is judged here. The header decides: comparing
 * sizes would also accuse small, cancelled and prefetched files. Files whose headers were not seen are left out.
 */
export function textCompression(items, sent) {
  const files = items.filter((i) => TEXT.test(i.mimeType ?? '') && i.statusCode === 200 && i.finished !== false && i.resourceSize >= 2048 && sent.has(i.url))
  const plain = files.filter((i) => !/\b(br|gzip|deflate|zstd|dcb|dcz)\b/i.test(sent.get(i.url))).sort((a, b) => b.resourceSize - a.resourceSize)
  return { checked: files.length, uncompressed: plain.length, bytes: plain.reduce((n, i) => n + i.resourceSize, 0), examples: plain.slice(0, 5).map((i) => i.url.slice(0, 300)) }
}

export function summariseRequests(lhr, devtoolsLog) {
  const items = lhr.audits['network-requests']?.details?.items
  if (!items?.length) return null
  const host = new URL(lhr.finalDisplayedUrl).hostname.replace(/^www\./, '')
  const rows = items.filter((i) => /^https?:/.test(i.url)).map((i) => ({
    url: i.url.slice(0, 300), type: i.resourceType ?? 'Other', bytes: i.transferSize ?? 0,
    ms: Math.max(0, Math.round((i.networkEndTime ?? 0) - (i.networkRequestTime ?? 0))), status: i.statusCode ?? null,
    third_party: !new URL(i.url).hostname.endsWith(host),
  }))
  const types = {}
  for (const r of rows) { const t = (types[r.type] ??= { type: r.type, count: 0, bytes: 0 }); t.count += 1; t.bytes += r.bytes }
  const top = (key) => [...rows].sort((a, b) => b[key] - a[key]).slice(0, 8)
  return {
    count: rows.length, bytes: rows.reduce((n, r) => n + r.bytes, 0), third_party_count: rows.filter((r) => r.third_party).length,
    by_type: Object.values(types).sort((a, b) => b.bytes - a.bytes), largest: top('bytes'), slowest: top('ms'),
    text: devtoolsLog ? textCompression(items.filter((i) => /^https?:/.test(i.url)), encodings(devtoolsLog)) : null,
  }
}

async function runAxe(page) {
  await page.evaluate(await readFile(require.resolve('axe-core/axe.min.js'), 'utf8'))
  const result = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const r = await axe.run(document, { resultTypes: ['violations'], runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
    return {
      version: r.testEngine.version, passes: r.passes.length, incomplete: r.incomplete.length,
      violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, description: v.description, count: v.nodes.length, target: String(v.nodes[0]?.target?.[0] ?? '').slice(0, 160) })),
    }
  })
  return result
}

const attempt = async (work) => { try { return [await work(), null] } catch (e) { return [null, String(e?.message ?? e).split('\n')[0].slice(0, 200)] } }

const missing = (lhr, id) => lhr.audits[id]?.numericValue === undefined
const NAVIGATION_FAILED = (lhr) => Boolean(lhr.runtimeError?.code) && missing(lhr, 'first-contentful-paint')

/** Runs in the page before its own code. Constructed style sheets also work where the page's policy bans inline styles. */
function withoutAnimations() {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync('*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important}')
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
  const animate = Element.prototype.animate
  Element.prototype.animate = function (...args) {
    const animation = animate.apply(this, args)
    try { animation.finish() } catch { /* endless animations cannot finish */ }
    return animation
  }
}

/**
 * Chrome records no Largest Contentful Paint when all large content fades in from fully transparent. Lighthouse then
 * has no LCP, no Total Blocking Time (it is derived from LCP) and no score. Such a page is measured again, first with
 * its animations off, then with throttling applied for real, which gives Total Blocking Time without needing LCP.
 * `method` says which run the numbers come from.
 */
export async function runLighthouse(browser, url, strategy, deadline = Infinity) {
  const run = async (settings = {}, prepare) => {
    const page = await browser.newPage()
    try {
      if (prepare) await page.evaluateOnNewDocument(prepare)
      const result = await lighthouse(url, {
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'], disableFullPageScreenshot: true, maxWaitForLoad: 35_000, logLevel: 'error', output: 'json', ...settings,
      }, strategy === 'desktop' ? desktopConfig : undefined, page)
      if (!result) throw new Error('Lighthouse returned no result.')
      return { lhr: result.lhr, log: result.artifacts?.DevtoolsLog }
    } finally { await page.close().catch(() => {}) }
  }
  const started = Date.now()
  const { lhr: first, log } = await run()
  const took = Date.now() - started
  const enoughTime = () => Date.now() + took * 1.5 < deadline
  if (NAVIGATION_FAILED(first) || !missing(first, 'largest-contentful-paint')) return { lhr: first, log, method: 'standard' }

  if (enoughTime()) {
    const [still] = await attempt(() => run({}, withoutAnimations))
    if (still && !missing(still.lhr, 'largest-contentful-paint') && still.lhr.categories.performance.score !== null) return { ...still, method: 'animations_off' }
  }
  if (missing(first, 'total-blocking-time') && enoughTime()) {
    const [throttled] = await attempt(() => run({ throttlingMethod: 'devtools', onlyCategories: ['performance'] }))
    if (throttled && !missing(throttled.lhr, 'total-blocking-time')) {
      first.audits['total-blocking-time'] = throttled.lhr.audits['total-blocking-time']
      return { lhr: first, log, method: 'tbt_separate' }
    }
  }
  return { lhr: first, log, method: 'standard' }
}

export async function audit(url, strategy, { deadline, onBrowser } = {}) {
  const proxy = await startProxy()
  let browser
  try {
    const options = await browserOptions()
    browser = await puppeteer.launch({
      ...options,
      env: { PATH: process.env.PATH, HOME: '/tmp', TMPDIR: process.env.TMPDIR ?? '/tmp', LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH, FONTCONFIG_PATH: process.env.FONTCONFIG_PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP, LOCALAPPDATA: process.env.LOCALAPPDATA },
      // Chrome would otherwise try HTTPS first and show a warning page for sites that only offer HTTP.
      args: [...options.args, '--disable-features=HttpsUpgrades,HttpsFirstBalancedMode,HttpsFirstBalancedModeAutoEnable', `--proxy-server=http://127.0.0.1:${proxy.port}`, '--proxy-bypass-list=<-loopback>', '--disable-quic', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--deny-permission-prompts'],
    })
    onBrowser?.(browser.process()?.pid)
    // The phone run also needs time for axe-core and the layout test.
    const { lhr, log, method } = await runLighthouse(browser, url, strategy, (deadline ?? Infinity) - (strategy === 'mobile' ? 20_000 : 5_000))
    const out = { lighthouseResult: trim(lhr), method, resources: summariseRequests(lhr, log), screenshot: lhr.audits['final-screenshot']?.details?.data ?? null, final_url: lhr.finalDisplayedUrl }
    if (strategy === 'mobile') {
      const phone = await browser.newPage()
      await phone.setBypassCSP(true) // so axe-core can be injected; affects this tab only
      await phone.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
      const [, loadError] = await attempt(() => phone.goto(url, { waitUntil: 'load', timeout: 30_000 }))
      await phone.waitForNetworkIdle({ idleTime: 500, timeout: 4_000 }).catch(() => {})
      if (loadError && phone.url() === 'about:blank') Object.assign(out, { layout: null, layout_error: loadError, axe: null, axe_error: loadError, html: null })
      else {
        const [html] = await attempt(() => phone.content())
        const [axe, axeError] = await attempt(() => runAxe(phone))
        const [layout, layoutError] = await attempt(() => inspectLayout(phone))
        Object.assign(out, { html: html?.slice(0, HTML_LIMIT) ?? null, axe, axe_error: axeError, layout, layout_error: layoutError })
      }
    }
    return { ...out, blocked_requests: proxy.blocked.length }
  } finally {
    await browser?.close().catch(() => browser?.process()?.kill('SIGKILL'))
    proxy.close()
  }
}
