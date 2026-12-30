import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { measure } from '../layout.js'

const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => p && existsSync(p))

test('small menu links count, links inside a sentence do not', { skip: !chrome && 'no Chrome found' }, async () => {
  const browser = await puppeteer.launch({ executablePath: chrome, args: process.platform === 'linux' ? ['--no-sandbox'] : [] })
  try {
    const page = await browser.newPage()
    await page.setContent('<style>*{font:14px/16px Arial}</style><ul><li><a href="#a">Menu one</a></li><li><a href="#b">Menu two</a></li></ul><p>Read <a href="#c">this page</a> before you start.</p>')
    const found = await page.evaluate(measure)
    assert.deepEqual([found.targets, found.tiny_targets], [2, 2])
  } finally { await browser.close() }
})
