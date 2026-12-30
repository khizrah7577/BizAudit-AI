/**
 * The only way out for the browser. An audited page chooses what the browser loads, so it could point it at
 * internal addresses. Every connection goes through this proxy, which resolves the name itself, requires every
 * answer to be public, and connects to the exact address it checked.
 */
import dns from 'node:dns/promises'
import http from 'node:http'
import net from 'node:net'
import ipaddr from 'ipaddr.js'

const PORTS = new Set([80, 443])
const MAX_BYTES = 80 * 1024 * 1024
// Public according to the library, but used by cloud platforms for internal services.
const BLOCKED = [[ipaddr.parse('168.63.129.16'), 32], [ipaddr.parse('192.88.99.0'), 24]]

export function isPublic(address) {
  let ip
  try { ip = ipaddr.process(address) } catch { return false }
  if (ip.range() !== 'unicast') return false
  return !BLOCKED.some(([net4, bits]) => ip.kind() === 'ipv4' && ip.match(net4, bits))
}

export async function resolvePublic(host, port, lookup = dns.lookup) {
  if (!PORTS.has(port)) throw new Error('port not allowed')
  const answers = await lookup(host.replace(/^\[|\]$/g, ''), { all: true })
  if (!answers.length || !answers.every((a) => isPublic(a.address))) throw new Error('address not allowed')
  return (answers.find((a) => a.family === 4) ?? answers[0]).address
}

export async function startProxy({ lookup } = {}) {
  let bytes = 0
  const blocked = []
  const sockets = new Set()
  const count = (chunk) => { bytes += chunk.length; if (bytes > MAX_BYTES) for (const s of sockets) s.destroy() }
  const track = (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); s.on('error', () => s.destroy()) }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url)
      if (url.protocol !== 'http:') throw new Error('protocol not allowed')
      const port = Number(url.port || 80)
      const address = await resolvePublic(url.hostname, port, lookup)
      const headers = { ...req.headers, host: url.host }
      delete headers['proxy-connection']
      const upstream = http.request({ host: address, port, method: req.method, path: url.pathname + url.search, headers, timeout: 30_000 }, (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers)
        r.on('data', count)
        r.pipe(res)
      })
      upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end() })
      upstream.on('timeout', () => upstream.destroy())
      req.pipe(upstream)
    } catch {
      blocked.push(String(req.url).slice(0, 200))
      res.writeHead(403).end()
    }
  })
  server.on('connection', track)
  server.on('connect', async (req, client, head) => {
    try {
      const { hostname, port } = new URL(`http://${req.url}`)
      const target = Number(port || 80) // URL drops the default port 80
      const address = await resolvePublic(hostname, target, lookup)
      const upstream = net.connect(target, address, () => {
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n')
        if (head.length) upstream.write(head)
        upstream.pipe(client)
        client.pipe(upstream)
      })
      track(upstream)
      upstream.on('data', count)
      upstream.on('close', () => client.destroy())
      client.on('close', () => upstream.destroy())
    } catch {
      blocked.push(String(req.url).slice(0, 200))
      client.end('HTTP/1.1 403 Forbidden\r\n\r\n')
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    port: server.address().port,
    blocked,
    close: () => { for (const s of sockets) s.destroy(); server.close() },
  }
}
