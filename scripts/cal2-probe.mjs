// Calibration with a proved pose: setPose on the ?qaosm hook puts the visitor exactly where the run
// says, and the run reads the pose back before it measures, so a pair is always the same camera.
import { createServer } from 'node:http'
import { readFile, appendFile } from 'node:fs/promises'
import { extname, join, normalize, resolve } from 'node:path'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'

const ROOT = resolve(process.argv[2] || 'out')
const PREFIX = (process.argv[3] || '/people-of-vizag').replace(/\/$/, '')
const LABEL = process.env.PROBE_LABEL || 'build'
const PORT = Number(process.env.PROBE_PORT || 4173)
const POSES = [
  { name: 'spawn', x: 73.5, z: -182.7 },
  { name: 'dense', x: -683.0, z: 629.6 },
]
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.map': 'application/json', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }

const lines = []
const say = (s) => { lines.push(s); console.log(s) }
const summary = async () => {
  if (!process.env.GITHUB_STEP_SUMMARY) return
  await appendFile(process.env.GITHUB_STEP_SUMMARY, ['## cal2 ' + LABEL, '', '```', ...lines, '```', ''].join('\n')).catch(() => {})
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

const coverage = async (page) => {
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
  return { colours: counts.size, dominant: +(top / total).toFixed(3), nonDominant: +(1 - top / total).toFixed(3) }
}

const measure = async (page, pose) => {
  const applied = await page.evaluate(({ x, z }) => {
    const c = window.__coll
    if (!c || !c.setPose) return 'no setPose'
    return c.setPose(x, z, 0)
  }, pose)
  await page.waitForTimeout(1200)
  const back = await page.evaluate(() => (window.__coll ? window.__coll.pos() : null))
  await page.evaluate(() => { if (window.__draw) { window.__draw.calls = 0; window.__draw.tris = 0 } })
  await page.waitForTimeout(1500)
  const draw = await page.evaluate(() => ({ calls: window.__draw ? window.__draw.calls : null, tris: window.__draw ? Math.round(window.__draw.tris) : null }))
  const cov = await coverage(page)
  const err = Math.hypot((back ? back[0] : 0) - pose.x, (back ? back[2] : 0) - pose.z)
  say(`${pose.name}: asked ${pose.x},${pose.z} | applied ${JSON.stringify(applied)} | read back ${JSON.stringify(back)} | off by ${err.toFixed(1)} m | calls=${draw.calls} tris=${draw.tris} colours=${cov.colours} dominant=${cov.dominant} nonDominant=${cov.nonDominant}`)
  return err
}

try {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox', '--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })
  await page.addInitScript(COUNTER)
  await page.goto(`http://127.0.0.1:${PORT}${PREFIX}/?qaosm=1&cb=${Date.now()}`, { waitUntil: 'load', timeout: 60_000 })
  await page.waitForSelector('canvas', { timeout: 60_000 })
  await page.waitForTimeout(3500)
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => /PLACES ·/.test(document.body.innerText), null, { timeout: 60_000 })
  await page.evaluate(() => { const el = [...document.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') || '').startsWith('Districts of Vizag')); if (el) el.click() })
  await page.waitForTimeout(2500)
  await page.evaluate(() => { const rows = [...document.querySelectorAll('button')].filter((x) => /JODUGULLAPALEM/i.test(x.innerText || '')); if (rows[0]) rows[0].click() })
  await page.waitForTimeout(20_000)
  for (const pose of POSES) {
    const err = await measure(page, pose)
    await page.screenshot({ path: `cal2-${LABEL}-${pose.name}.png` }).catch(() => {})
    if (err > 2) say(`WARNING: pose ${pose.name} did not stick (${err.toFixed(1)} m off) - the numbers for it are not a fixed-camera comparison`)
  }
  await browser.close()
} catch (e) {
  say('PROBE THREW: ' + (e && e.message ? e.message : String(e)))
} finally {
  server.close()
  await summary()
}
