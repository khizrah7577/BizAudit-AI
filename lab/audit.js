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

const KEEP = ['score', 'title', 'description', 'displayValue', 'scoreDisplayMode', 'numericValue']

/** Only the parts the backend uses; a full report is several megabytes. */
function trim(lhr) {
  const audits = {}
  for (const [id, audit] of Object.entries(lhr.audits)) audits[id] = Object.fromEntries(KEEP.filter((k) => audit[k] !== undefined).map((k) => [k, audit[k]]))
  const categories = {}
  for (const [id, c] of Object.entries(lhr.categories)) categories[id] = { score: c.score, auditRefs: c.auditRefs.map(({ id, group }) => ({ id, group })) }
  return { lighthouseVersion: lhr.lighthouseVersion, categories, audits, runtimeError: lhr.runtimeError ?? null }
}

export function summariseRequests(lhr) {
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

export async function audit(url, strategy) {
  const proxy = await startProxy()
  let browser
  try {
    const options = await browserOptions()
    browser = await puppeteer.launch({
      ...options,
      env: { PATH: process.env.PATH, HOME: '/tmp', TMPDIR: process.env.TMPDIR ?? '/tmp', LD_LIBRARY_PATH: process.env.LD_LIBRARY_PATH, FONTCONFIG_PATH: process.env.FONTCONFIG_PATH, SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP, LOCALAPPDATA: process.env.LOCALAPPDATA },
      args: [...options.args, `--proxy-server=http://127.0.0.1:${proxy.port}`, '--proxy-bypass-list=<-loopback>', '--disable-quic', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp', '--deny-permission-prompts'],
    })
    const page = await browser.newPage()
    const result = await lighthouse(url, {
      onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'], disableFullPageScreenshot: true, maxWaitForLoad: 35_000, logLevel: 'error', output: 'json',
    }, strategy === 'desktop' ? desktopConfig : undefined, page)
    if (!result) throw new Error('Lighthouse returned no result.')
    const { lhr } = result
    const out = { lighthouseResult: trim(lhr), resources: summariseRequests(lhr), screenshot: lhr.audits['final-screenshot']?.details?.data ?? null, final_url: lhr.finalDisplayedUrl }
    await page.close().catch(() => {})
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
