import test from 'node:test'
import assert from 'node:assert/strict'
import { encodings, textCompression } from '../audit.js'

const file = (name, mimeType, resourceSize, statusCode = 200) => ({ url: `https://a.test/${name}`, mimeType, resourceSize, statusCode, finished: true })
const reply = (name, headers) => ({ method: 'Network.responseReceived', params: { response: { url: `https://a.test/${name}`, headers } } })

test('the header decides whether a text file was compressed', () => {
  const sent = encodings([
    reply('', { 'content-encoding': 'br' }), reply('app.js', { 'Content-Type': 'text/javascript' }), reply('small.css', {}), reply('photo.webp', {}),
    reply('gone.js', {}), reply('ok.css', { 'Content-Encoding': 'gzip' }), { method: 'Network.dataReceived', params: {} },
  ])
  const found = textCompression([
    file('', 'text/html', 50_000), file('app.js', 'application/javascript', 80_000), file('small.css', 'text/css', 500), file('photo.webp', 'image/webp', 90_000),
    file('gone.js', 'text/javascript', 9_000, 404), file('ok.css', 'text/css', 7_000), file('unseen.js', 'text/javascript', 9_000),
  ], sent)
  assert.deepEqual(found, { checked: 3, uncompressed: 1, bytes: 80_000, examples: ['https://a.test/app.js'] })
})
