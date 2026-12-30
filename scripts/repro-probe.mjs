// Reproduce the camera-boom TDZ: put the visitor where the boom ray hits buildings and see whether the
// component throws. Same script for both builds, so "before" and "after" are the same test.
import { createServer } from 'node:http'
import { readFile, appendFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = resolve(process.argv[2] || 'out')
const PREFIX = (process.argv[3] || '/people-of-vizag').replace(/\/$/, '')
const AT = process.argv[4] === undefined ? '-683.0,629.6,0' : process.argv[4] // '' means: use the build's own spawn
const LABEL = process.env.PROBE_LABEL || 'build'
const PORT = Number(process.env.PROBE_PORT || 4173)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.map': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

const lines = []
const say = (s) => { lines.push(s); console.log(s) }
const summary = async () => {
  if (!process.env.GITHUB_STEP_SUMMARY) return
  await appendFile(process.env.GITHUB_STEP_SUMMARY, ['## repro ' + LABEL, '', '```', ...lines, '```', ''].join('\n')).catch(() => {})
}

const server = createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0]
  if (!url.startsWith(PREFIX)) return res.writeHead(404).end('outside')
  let rel = normalize(url.slice(PREFIX.length)).replace(/^(\.\.[/\\])+/, '')
  if (rel === '' || rel === '/' || rel.endsWith('/')) rel = join(rel, 'index.html')
  try {
    const body = await readFile(join(ROOT, rel))
    res.writeHead(200, { 'content-type': TYPES[extname(rel).toLowerCase()] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end('missing ' + rel)
  }
})
await new Promise((r) => server.listen(PORT, '127.0.0.1', r))

let threw = 0
try {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox', '--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (e) => { threw++; say('PAGEERROR: ' + (e && e.message) + ' | ' + String(e && e.stack).split('\n')[1]) })
  page.on('console', (m) => { if (m.type() === 'error') say('CONSOLE ERROR: ' + m.text().slice(0, 300)) })

  const q = AT ? `at=${AT}&` : ''
  const url = `http://127.0.0.1:${PORT}${PREFIX}/?${q}cb=${Date.now()}`
  say('label: ' + LABEL + ' | at: ' + (AT || '(the build\'s own spawn)'))
  await page.goto(url, { waitUntil: 'load', timeout: 60_000 })
  await page.waitForSelector('canvas', { timeout: 60_000 })
  await page.waitForTimeout(3500)
  await page.keyboard.press('Enter')
  const up = await page.waitForFunction(() => /PLACES ·/.test(document.body.innerText), null, { timeout: 60_000 }).then(() => true).catch(() => false)
  say('city loaded: ' + up)
  await page.evaluate(() => { const el = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Districts of Vizag')); if (el) el.click() })
  await page.waitForTimeout(2500)
  const clicked = await page.evaluate(() => { const rows = [...document.querySelectorAll('button')].filter((x) => /JODUGULLAPALEM/i.test(x.innerText || '')); if (!rows.length) return false; rows[0].click(); return true })
  say('district clicked: ' + clicked)
  await page.waitForTimeout(20_000)
  say('page says: ' + (await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 200))))
  await page.screenshot({ path: 'repro-' + LABEL + '.png' }).catch(() => {})
  await browser.close()
} catch (e) {
  say('PROBE THREW: ' + (e && e.message ? e.message : String(e)))
} finally {
  server.close()
  say('pageerrors: ' + threw)
  await summary()
}
