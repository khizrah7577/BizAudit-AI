import { Worker } from 'node:worker_threads'

/**
 * Runs one test in its own thread. Lighthouse keeps global state and cannot be cancelled, so a run that is only
 * abandoned would go on in the background and spoil the next one. Ending the thread and its browser ends it for good.
 */
export function runAudit(url, strategy, limitMs, file = new URL('./worker.js', import.meta.url)) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(file, { workerData: { url, strategy, deadline: Date.now() + limitMs } })
    let pid
    let ended = false
    const end = async (settle, value) => {
      if (ended) return
      ended = true
      clearTimeout(timer)
      await worker.terminate().catch(() => {})
      if (pid) try { process.kill(pid, 'SIGKILL') } catch { /* already closed */ }
      settle(value)
    }
    const timer = setTimeout(() => end(reject, new Error('The page took too long to test.')), limitMs)
    worker.on('message', (m) => { if (m.pid) pid = m.pid; else if (m.error !== undefined) end(reject, new Error(m.error)); else end(resolve, m.result) })
    worker.on('error', (e) => end(reject, e))
    worker.on('exit', () => end(reject, new Error('The browser test stopped unexpectedly.')))
  })
}
