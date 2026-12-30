import express from 'express'
import { audit } from './audit.js'

const LIMIT_MS = 100_000
const app = express()
app.use(express.json({ limit: '10kb' }))

// One browser at a time: two on the same processor would slow each other down and spoil the measurements.
let tail = Promise.resolve()
let waiting = 0

app.get('/health', (_req, res) => res.json({ status: 'ok' }))

app.post('/audit', async (req, res) => {
  const { url, strategy } = req.body ?? {}
  let parsed
  try { parsed = new URL(url) } catch { /* handled below */ }
  if (!parsed || !['http:', 'https:'].includes(parsed.protocol) || !['mobile', 'desktop'].includes(strategy)) return res.status(422).json({ error: 'Send a http(s) url and a strategy of mobile or desktop.' })
  if (waiting >= 3) return res.status(503).json({ error: 'The browser is busy with other audits. Try again in a minute.' })
  waiting += 1
  const started = Date.now()
  const turn = tail.then(() => {
    let timer
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('The page took too long to test.')), LIMIT_MS) })
    return Promise.race([audit(parsed.href, strategy), timeout]).finally(() => clearTimeout(timer))
  })
  tail = turn.catch(() => {})
  try {
    const cpu = process.cpuUsage()
    const result = await turn
    const used = process.cpuUsage(cpu)
    console.log(JSON.stringify({ event: 'audit', strategy, ms: Date.now() - started, node_cpu_ms: Math.round((used.user + used.system) / 1000) }))
    res.json(result)
  } catch (e) {
    console.error(JSON.stringify({ event: 'audit_failed', strategy, message: String(e?.message ?? e).slice(0, 300) }))
    res.status(500).json({ error: String(e?.message ?? 'The browser test failed.').split('\n')[0].slice(0, 200) })
  } finally {
    waiting -= 1
  }
})

export default app
if (!process.env.VERCEL) app.listen(Number(process.env.PORT ?? 8100), process.env.HOST ?? '127.0.0.1', () => console.log('Lab is ready'))
