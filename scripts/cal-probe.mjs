// Calibration probe for the visual assertions: how much does the renderer draw, and how much of the
// frame is one colour? No app changes - draw calls and triangles are counted by patching the WebGL
// context before the page's own code runs.
import { createServer } from 'node:http'
import { readFile, appendFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'

const ROOT = resolve(process.argv[2] || 'out')
const PREFIX = (process.argv[3] || '/people-of-vizag').replace(/\/$/, '')
const LABEL = process.env.PROBE_LABEL || 'build'
const PORT = Number(process.env.PROBE_PORT || 4173)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.map': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

const lines = []
const say = (s) => { lines.push(s); console.log(s) }
const summary = async () => {
  if (!process.env.GITHUB_STEP_SUMMARY) return
  await appendFile(process.env.GITHUB_STEP_SUMMARY, ['## cal ' + LABEL, '', '```', ...lines, '```', ''].join('\n')).catch(() => {})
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

// Count what the GPU is asked to draw, without touching the app: patch the context prototypes.
const COUNTER = `
  (() => {
    const c = { calls: 0, tris: 0 }
    window.__draw = c
    const patch = (proto) => {
      if (!proto) return
      const de = proto.drawElements, da = proto.drawArrays
      if (de) proto.drawElements = function (mode, count, ...rest) { c.calls++; c.tris += count / 3; return de.call(this, mode, count, ...rest) }
      if (da) proto.drawArrays = function (mode, first, count, ...rest) { c.calls++; c.tris += count / 3; return da.call(this, mode, first, count, ...rest) }
    }
    patch(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype)
    patch(window.WebGLRenderingContext && WebGLRenderingContext.prototype)
  })()
`

const measure = async (page, label) => {
  await page.evaluate(() => { if (window.__draw) { window.__draw.calls = 0; window.__draw.tris = 0 } })
  await page.waitForTimeout(1500)
  const draw = await page.evaluate(() => ({ calls: window.__draw ? window.__draw.calls : null, tris: window.__draw ? Math.round(window.__draw.tris) : null }))
  const buf = await page.screenshot()
  const png = PNG.sync.read(buf)
  const counts = new Map()
  let total = 0
  for (let i = 0; i < png.data.length; i += 4) {
    const key = (png.data[i] >> 3) << 10 | (png.data[i + 1] >> 3) << 5 | (png.data[i + 2] >> 3)
    counts.set(key, (counts.get(key) || 0) + 1)
    total++
  }
  const top = Math.max(...counts.values())
  const coverage = 1 - top / total
  say(`${label}: calls=${draw.calls} tris=${draw.tris} colours=${counts.size} dominant=${(top / total).toFixed(3)} nonDominant=${coverage.toFixed(3)} viewport=${page.viewportSize().width}x${page.viewportSize().height}`)
  return { draw, coverage }
}

const run = async (browser, at, label) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  await page.addInitScript(COUNTER)
  const q = at ? `at=${at}&` : ''
  await page.goto(`http://127.0.0.1:${PORT}${PREFIX}/?${q}cb=${Date.now()}`, { waitUntil: 'load', timeout: 60_000 })
  await page.waitForSelector('canvas', { timeout: 60_000 })
  await page.waitForTimeout(3500)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => /PLACES ·/.test(document.body.innerText), null, { timeout: 60_000 })
  await page.evaluate(() => { const el = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Districts of Vizag')); if (el) el.click() })
  await page.waitForTimeout(2500)
  await page.evaluate(() => { const rows = [...document.querySelectorAll('button')].filter((x) => /JODUGULLAPALEM/i.test(x.innerText || '')); if (rows[0]) rows[0].click() })
  await page.waitForTimeout(20_000)
  const r = await measure(page, `${label} at=${at || 'own spawn'}`)
  await page.screenshot({ path: `cal-${LABEL}-${label}.png` }).catch(() => {})
  await page.close()
  return r
}

try {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox', '--no-sandbox'] })
  await run(browser, '', 'own')
  await run(browser, '73.5,-182.7,0', 'fixed-at')
  await browser.close()
} catch (e) {
  say('PROBE THREW: ' + (e && e.message ? e.message : String(e)))
} finally {
  server.close()
  await summary()
}
