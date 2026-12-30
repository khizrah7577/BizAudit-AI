import assert from 'node:assert/strict'
import http from 'node:http'
import { test } from 'node:test'
import { isPublic, resolvePublic, startProxy } from '../proxy.js'
import { summariseRequests } from '../audit.js'

test('internal addresses are never public', () => {
  for (const ip of ['127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '168.63.129.16', '::1', 'fe80::1', 'fd00:ec2::254', '::ffff:127.0.0.1', '64:ff9b::a9fe:a9fe', '224.0.0.1', 'nonsense'])
    assert.equal(isPublic(ip), false, ip)
  assert.equal(isPublic('93.184.216.34'), true)
})

test('every DNS answer must be public, and only web ports are allowed', async () => {
  const lookup = async () => [{ address: '93.184.216.34', family: 4 }, { address: '127.0.0.1', family: 4 }]
  await assert.rejects(resolvePublic('mixed.example', 443, lookup))
  await assert.rejects(resolvePublic('example.com', 22, async () => [{ address: '93.184.216.34', family: 4 }]))
  assert.equal(await resolvePublic('example.com', 443, async () => [{ address: '93.184.216.34', family: 4 }]), '93.184.216.34')
})

test('the proxy refuses to reach this machine', async () => {
  const secret = http.createServer((_q, r) => r.end('secret')).listen(0, '127.0.0.1')
  await new Promise((r) => secret.on('listening', r))
  const proxy = await startProxy()
  const viaProxy = (options) => new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port: proxy.port, ...options })
    req.on('response', (r) => resolve(r.statusCode)).on('connect', (r) => resolve(r.statusCode)).on('error', () => resolve('error'))
    req.end()
  })
  assert.equal(await viaProxy({ path: `http://127.0.0.1:${secret.address().port}/` }), 403)
  assert.equal(await viaProxy({ path: 'http://localhost/' }), 403)
  assert.equal(await viaProxy({ path: 'http://169.254.169.254/latest/meta-data/' }), 403)
  assert.equal(await viaProxy({ method: 'CONNECT', path: '127.0.0.1:443' }), 403)
  assert.equal(proxy.blocked.length, 4)
  proxy.close(); secret.close()
})

test('requests are added up by type', () => {
  const s = summariseRequests({ finalDisplayedUrl: 'https://www.example.com/', audits: { 'network-requests': { details: { items: [
    { url: 'https://example.com/', resourceType: 'Document', transferSize: 100, networkRequestTime: 0, networkEndTime: 50 },
    { url: 'https://cdn.other.net/a.js', resourceType: 'Script', transferSize: 900, networkRequestTime: 10, networkEndTime: 300 },
    { url: 'data:image/png;base64,AA', resourceType: 'Image' }] } } } })
  assert.deepEqual([s.count, s.bytes, s.third_party_count, s.largest[0].type, s.slowest[0].ms], [2, 1000, 1, 'Script', 290])
})
