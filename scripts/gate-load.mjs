// The pre-publish gate: serve the built export and open it the way a person opens the site.
//
// It exists because two failures on 30 Dec were both "I checked something adjacent to the thing":
// a rule test that ran a copy of the logic instead of the shipped bundle, and a stale CDN build-id
// read judged as live. A type-check passed on the broken commit too, because the fault was in the
// emitted chunk, not in the types. So this runs the artifact, in a browser, before anything is
// published: the page loads, a district entry produces no uncaught error, and the HUD reports the
// district it entered.
//
//   node scripts/gate-load.mjs [exportDir] [basePath]
//
// Exits non-zero with the captured errors when the gate fails. Writes gate-frame.png for the run.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = resolve(process.argv[2] || 'out')
const PREFIX = (process.argv[3] || '/people-of-vizag').replace(/\/$/, '')
const PORT = 4173
const DISTRICT = process.env.GATE_DISTRICT || 'JODUGULLAPALEM'
const LOAD_MS = 150_000

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

// The export is built with a basePath, so it has to be served under that prefix or every asset 404s.
const server = createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0]
  if (!url.startsWith(PREFIX)) {
    res.writeHead(404).end('outside the base path')
    return
  }
  let rel = normalize(url.slice(PREFIX.length)).replace(/^(\.\.[/\\])+/, '')
  if (rel === '' || rel === '/' || rel.endsWith('/')) rel = join(rel, 'index.html')
  const file = join(ROOT, rel)
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end('not found: ' + rel)
  }
})

const fail = (why, errors) => {
  console.error('GATE FAILED: ' + why)
  for (const e of errors.slice(0, 12)) console.error('  ' + e)
  process.exit(1)
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r))
const base = `http://127.0.0.1:${PORT}${PREFIX}/`
console.log('gate: serving ' + ROOT + ' at ' + base)

const errors = []
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('pageerror', (e) => errors.push('pageerror: ' + (e && e.message ? e.message : String(e))))
page.on('console', (m) => {
  if (m.type() !== 'error') return
  const t = m.text()
  // A missing optional asset is noise; a runtime fault in the bundle is not.
  if (/ReferenceError|TypeError|is not a function|Cannot access|before initialization/i.test(t)) errors.push('console: ' + t.slice(0, 400))
})

let entered = ''
try {
  await page.goto(base + '?cb=' + Date.now(), { waitUntil: 'load', timeout: 60_000 })

  // The splash takes ENTER from the keyboard.
  await page.waitForTimeout(1200)
  await page.keyboard.press('Enter')

  await page.waitForFunction(() => /PLACES ·/.test(document.body.innerText), null, { timeout: LOAD_MS })
  console.log('gate: city loaded')

  // The city list, then the district. Both are real buttons in the HUD.
  const opened = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Districts of Vizag'))
    if (!el) return false
    el.click()
    return true
  })
  if (!opened) fail('the city list button was not on the page', errors)
  await page.waitForTimeout(2500)

  const clicked = await page.evaluate((name) => {
    const rows = [...document.querySelectorAll('button')].filter((x) => new RegExp(name, 'i').test(x.innerText || ''))
    if (!rows.length) return false
    rows[0].click()
    return true
  }, DISTRICT)
  if (!clicked) fail(`no district row matching ${DISTRICT} in the city list`, errors)

  await page.waitForFunction(
    (name) => new RegExp(name, 'i').test(document.body.innerText) && /PLACES ·/.test(document.body.innerText),
    DISTRICT,
    { timeout: LOAD_MS },
  )
  // The HUD reports the district before the world is mounted; give the mount its window, then judge.
  await page.waitForTimeout(20_000)
  entered = (await page.evaluate(() => (document.body.innerText || '').split('\n').filter((s) => /^[A-Z][A-Z .]{3,}$/.test(s)).slice(0, 3).join(' | '))) || ''
  console.log('gate: entered ' + (entered || '(nothing reported)'))
  if (!new RegExp(DISTRICT, 'i').test(entered)) fail(`the HUD does not name ${DISTRICT} after the switch`, errors)
} catch (e) {
  await page.screenshot({ path: 'gate-frame.png' }).catch(() => {})
  await browser.close()
  server.close()
  fail('threw while driving the page: ' + (e && e.message ? e.message : String(e)), errors)
}

await page.screenshot({ path: 'gate-frame.png' }).catch(() => {})
await browser.close()
server.close()

if (errors.length) fail('the shipped bundle logged a runtime fault', errors)
console.log(`gate: PASS - loaded the built export, entered ${DISTRICT}, no uncaught runtime errors`)
