// Diagnostic probe for the pre-publish gate: what does the built export actually do in headless chromium?
// Prints evidence and exits 0 - this is a probe, not a gate. Run it on a scratch branch, never in the deploy path.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = resolve(process.argv[2] || 'out')
const PREFIX = (process.argv[3] || '/people-of-vizag').replace(/\/$/, '')
const PORT = 4173
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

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

const flags = process.env.PROBE_FLAGS || '--use-gl=swiftshader,--enable-unsafe-swiftshader,--disable-gpu-sandbox,--no-sandbox'
const browser = await chromium.launch({ args: flags.split(',').filter(Boolean) })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const log = []
page.on('console', (m) => log.push(m.type() + ': ' + m.text().slice(0, 300)))
page.on('pageerror', (e) => log.push('pageerror: ' + (e && e.message ? e.message : String(e))))

const snap = async (label) => ({
  label,
  text: ((await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ')).slice(0, 220),
  canvases: await page.evaluate(() => document.querySelectorAll('canvas').length),
  webgl2: await page.evaluate(() => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2') } catch { return 'threw' } }),
  webgl1: await page.evaluate(() => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl') } catch { return 'threw' } }),
})

await page.goto(`http://127.0.0.1:${PORT}${PREFIX}/?cb=${Date.now()}`, { waitUntil: 'load', timeout: 60_000 })
await page.waitForTimeout(4000)
const a = await snap('after load')

await page.keyboard.press('Enter')
await page.waitForTimeout(12000)
const b = await snap('after Enter')

await page.mouse.click(640, 400)
await page.waitForTimeout(12000)
const c = await snap('after click')

await page.screenshot({ path: 'gate-probe.png' }).catch(() => {})
await browser.close()
server.close()

console.log('PROBE flags: ' + flags)
console.log('PROBE ' + JSON.stringify({ a, b, c }, null, 1))
console.log('PROBE console (' + log.length + ' lines):')
for (const l of log.slice(0, 40)) console.log('  ' + l)
