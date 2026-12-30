import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { runAudit } from '../run.js'

const script = (code) => new URL(`data:text/javascript,${encodeURIComponent(`import { parentPort, workerData } from 'node:worker_threads';${code}`)}`)

test('a result, an error and a crash all reach the caller', async () => {
  assert.equal(await runAudit('u', 'mobile', 5000, script('parentPort.postMessage({ result: workerData.url })')), 'u')
  await assert.rejects(runAudit('u', 'mobile', 5000, script("parentPort.postMessage({ error: 'no page' })")), /no page/)
  await assert.rejects(runAudit('u', 'mobile', 5000, script("Promise.reject(new Error('stray'))")), /stray/)
})

test('a test that takes too long is ended together with its browser', async () => {
  const browser = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'])
  const closed = new Promise((r) => browser.on('exit', r))
  await assert.rejects(runAudit('u', 'mobile', 400, script(`parentPort.postMessage({ pid: ${browser.pid} }); setInterval(() => {}, 1000)`)), /too long/)
  await closed
})
