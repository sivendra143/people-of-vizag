// The pre-publish gate: serve the built export and open it the way a person opens the site.
//
// It exists because two failures on 30 Dec were both "I checked something adjacent to the thing":
// a rule test that ran a copy of the logic instead of the shipped bundle, and a stale CDN build-id
// read judged as live. A type-check passed on the broken commit as well, because the fault was in
// the emitted chunk and not in the types. So this runs the artifact, in a browser, before anything
// is published.
//
// First version pressed Enter 1.2 s after load, before the splash was listening, and then waited for
// a state the app had never been asked to enter. The probe on the gate-probe branch measured it:
// headless chromium has WebGL (webgl2 true, webgl1 true) and the city loads fine once the keypress
// lands. So the fix is to wait for the splash to be interactive, press, and fall back to a click.
//
//   node scripts/gate-load.mjs [exportDir] [basePath]
import { createServer } from 'node:http'
import { readFile, appendFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'

const ROOT = resolve(process.argv[2] || 'out')
const PREFIX = (process.argv[3] || '/people-of-vizag').replace(/\/$/, '')
const PORT = 4173
const DISTRICT = process.env.GATE_DISTRICT || 'JODUGULLAPALEM'
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

const lines = []
const say = (s) => { lines.push(s); console.log(s) }
const summary = async () => {
  if (!process.env.GITHUB_STEP_SUMMARY) return
  await appendFile(process.env.GITHUB_STEP_SUMMARY, ['## gate', '', '```', ...lines, '```', ''].join('\n')).catch(() => {})
}

const server = createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0]
  if (!url.startsWith(PREFIX)) return res.writeHead(404).end('outside the base path')
  let rel = normalize(url.slice(PREFIX.length)).replace(/^(\.\.[/\\])+/, '')
  if (rel === '' || rel === '/' || rel.endsWith('/')) rel = join(rel, 'index.html')
  try {
    const body = await readFile(join(ROOT, rel))
    res.writeHead(200, { 'content-type': TYPES[extname(rel).toLowerCase()] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end('not found: ' + rel)
  }
})

const fail = async (why, errors) => {
  say('GATE FAILED: ' + why)
  for (const e of errors.slice(0, 12)) say('  ' + e)
  await summary()
  process.exit(1)
}

await new Promise((r) => server.listen(PORT, '127.0.0.1', r))
const base = `http://127.0.0.1:${PORT}${PREFIX}/`
say('serving ' + ROOT + ' at ' + base)

const errors = []
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox', '--no-sandbox'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
page.on('pageerror', (e) => errors.push('pageerror: ' + (e && e.message ? e.message : String(e))))
page.on('console', (m) => {
  if (m.type() !== 'error') return
  const t = m.text()
  if (/ReferenceError|TypeError|is not a function|Cannot access|before initialization/i.test(t)) errors.push('console: ' + t.slice(0, 300))
})

let entered = ''
try {
  await page.goto(base + '?cb=' + Date.now(), { waitUntil: 'load', timeout: 60_000 })

  // The splash has to be listening before the key lands: wait for the canvas, then a beat.
  await page.waitForSelector('canvas', { timeout: 60_000 })
  await page.waitForTimeout(3500)
  await page.keyboard.press('Enter')
  const started = await page
    .waitForFunction(() => /PLACES ·/.test(document.body.innerText), null, { timeout: 30_000 })
    .then(() => true)
    .catch(() => false)
  if (!started) {
    // Some builds want a click on the splash rather than a key.
    await page.mouse.click(640, 400)
    const clicked = await page
      .waitForFunction(() => /PLACES ·/.test(document.body.innerText), null, { timeout: 60_000 })
      .then(() => true)
      .catch(() => false)
    if (!clicked) await fail('the city never loaded: no "PLACES" after Enter and after a click', errors)
  }
  say('city loaded')

  const opened = await page.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Districts of Vizag'))
    if (!el) return false
    el.click()
    return true
  })
  if (!opened) await fail('the city list button was not on the page', errors)
  await page.waitForTimeout(2500)

  const clickedRow = await page.evaluate((name) => {
    const rows = [...document.querySelectorAll('button')].filter((x) => new RegExp(name, 'i').test(x.innerText || ''))
    if (!rows.length) return false
    rows[0].click()
    return true
  }, DISTRICT)
  if (!clickedRow) await fail(`no district row matching ${DISTRICT} in the city list`, errors)

  const arrived = await page
    .waitForFunction(
      (name) => new RegExp(name, 'i').test(document.body.innerText) && /PLACES ·/.test(document.body.innerText),
      DISTRICT,
      { timeout: 90_000 },
    )
    .then(() => true)
    .catch(() => false)
  if (!arrived) await fail(`the HUD never named ${DISTRICT} after the switch`, errors)
  await page.waitForTimeout(15_000)
  entered = (await page.evaluate(() => (document.body.innerText || '').split('\n').filter((s) => /^[A-Z][A-Z .]{3,}$/.test(s)).slice(0, 3).join(' | '))) || ''
  say('entered ' + (entered || '(nothing reported)'))
  if (!new RegExp(DISTRICT, 'i').test(entered)) await fail(`the HUD does not name ${DISTRICT} after the switch`, errors)
} catch (e) {
  await page.screenshot({ path: 'gate-frame.png' }).catch(() => {})
  await browser.close()
  server.close()
  await fail('threw while driving the page: ' + (e && e.message ? e.message : String(e)), errors)
}

await page.screenshot({ path: 'gate-frame.png' }).catch(() => {})
await browser.close()
server.close()

if (errors.length) await fail('the shipped bundle logged a runtime fault', errors)
say(`PASS - loaded the built export, entered ${DISTRICT}, no uncaught runtime errors`)
await summary()
