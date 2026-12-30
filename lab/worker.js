/** One browser test in its own thread, see run.js. */
import { parentPort, workerData } from 'node:worker_threads'
import { audit } from './audit.js'

const { url, strategy, deadline } = workerData
audit(url, strategy, { deadline, onBrowser: (pid) => parentPort.postMessage({ pid }) })
  .then((result) => parentPort.postMessage({ result }), (e) => parentPort.postMessage({ error: String(e?.message ?? e) }))
